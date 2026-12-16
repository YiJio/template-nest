// packages
import { Injectable } from '@nestjs/common';
// db
import { DatabaseService } from '../db/database.service.js';
import type { User } from '../db/types.js';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

// people who signed up with WeChat have no email until they add one
export const toPublicUser = (user: User) => ({
	id: user.id,
	email: user.email ?? null,
	username: user.username ?? null,
	displayName: user.displayName ?? null,
});

@Injectable()
export class UsersService {
	constructor(private readonly db: DatabaseService) {}

	private async deleteCredentials(userId: string) {
		for (const collection of [this.db.sessions, this.db.apiKeys, this.db.passkeys, this.db.identities, this.db.tokens]) {
			await collection.deleteMany({ userId });
		}
	}

	// permanently removes the person. add your own collections here
	async deleteAccount(userId: string) {
		await this.db.items.deleteMany({ ownerId: userId });
		await this.deleteCredentials(userId);
		await this.db.users.deleteById(userId);
	}

	// use after a provider has PROVEN the person owns this email (magic link, Google)
	async findOrCreateVerified(email: string, extra: Partial<User> = {}): Promise<User> {
		const normalized = normalizeEmail(email);
		const user = await this.db.users.findOne({ email: normalized });
		if (!user) return this.db.users.create({ email: normalized, emailVerified: true, ...extra });
		if (user.emailVerified) return Object.keys(extra).length ? (await this.db.users.updateById(user.id, extra))! : user;
		// the email was added without proof of ownership: drop everything that
		// could let whoever added it keep access
		await this.deleteCredentials(user.id);
		return (await this.db.users.updateById(user.id, { emailVerified: true, passwordHash: null, totpEnabled: false, totpSecret: null, ...extra }))!;
	}
}
