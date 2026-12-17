/*

one person can sign in many ways. each outside account (Google, WeChat) is an
"identity" bound to ONE user. password, magic link and passkeys already point at
the user directly.

rules:
* signing in with a known identity opens the account it is bound to
* binding happens only while signed in, and never moves an identity that belongs
  to someone else: sign out and sign in with it instead

*/

// packages
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
// db
import { DatabaseService } from '../db/database.service.js';
import type { User } from '../db/types.js';

export type ExternalIdentity = { provider: string; providerId: string };

// "wechat-mini", "wechat-app" and "wechat-union" are all "wechat" to the person
export const toFamily = (provider: string) => provider.split('-')[0];

@Injectable()
export class IdentitiesService {
	constructor(private readonly db: DatabaseService) {}

	private findAll(identities: ExternalIdentity[]) {
		return Promise.all(identities.map((identity) => this.db.identities.findOne(identity)));
	}

	// checks every identity before saving any of them
	async link(userId: string, identities: ExternalIdentity[]) {
		const found = await this.findAll(identities);
		if (found.some((row) => row && row.userId !== userId)) {
			throw new ConflictException('This account is already linked to another user. Sign out and sign in with it instead.');
		}
		const owned = await this.db.identities.find({ userId });
		for (const [i, identity] of identities.entries()) {
			if (found[i]) continue;
			if (owned.some((row) => row.provider === identity.provider)) throw new ConflictException('A different account of this kind is already linked. Unlink it first.');
			await this.db.identities.create({ userId, ...identity });
		}
	}

	async findUser(identities: ExternalIdentity[]): Promise<User | null> {
		const match = (await this.findAll(identities)).find(Boolean);
		return match ? this.db.users.findById(match.userId) : null;
	}

	// sign in with whichever identity is known, or create a new account
	async signIn(identities: ExternalIdentity[], newUser: Partial<User>): Promise<User> {
		const user = (await this.findUser(identities)) ?? (await this.db.users.create(newUser));
		// remember any identity we had not seen yet (e.g. the same person's second WeChat app)
		for (const identity of identities) {
			if (!(await this.db.identities.findOne(identity))) await this.db.identities.create({ userId: user.id, ...identity });
		}
		return user;
	}

	async list(userId: string) {
		return [...new Set((await this.db.identities.find({ userId })).map((row) => toFamily(row.provider)))];
	}

	async unlink(user: User, family: string) {
		const owned = await this.db.identities.find({ userId: user.id });
		const removing = owned.filter((row) => toFamily(row.provider) === family);
		if (!removing.length) throw new NotFoundException('That account is not linked.');
		const hasOtherWay = owned.length > removing.length || user.passwordHash || user.emailVerified || (await this.db.passkeys.findOne({ userId: user.id }));
		if (!hasOtherWay) throw new ConflictException('Add another way to sign in before removing this one.');
		for (const row of removing) await this.db.identities.deleteById(row.id);
	}
}
