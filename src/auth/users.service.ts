// packages
import { Injectable } from '@nestjs/common';
// db
import { DatabaseService } from '../db/database.service.js';
import type { User } from '../db/types.js';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const toPublicUser = (user: User) => ({
	id: user.id,
	email: user.email,
	username: user.username ?? null,
	displayName: user.displayName ?? null,
});

@Injectable()
export class UsersService {
	constructor(private readonly db: DatabaseService) {}

	// use after a provider has PROVEN the person owns this email (magic link, Google)
	async findOrCreateVerified(email: string, extra: Partial<User> = {}): Promise<User> {
		const normalized = normalizeEmail(email);
		const user = await this.db.users.findOne({ email: normalized });
		if (!user) return this.db.users.create({ email: normalized, emailVerified: true, ...extra });
		if (user.emailVerified) return (await this.db.users.updateById(user.id, { emailVerified: true, ...extra }))!;
		// the account was created without proof of ownership: drop everything that
		// could let whoever signed up first keep access
		await this.db.sessions.deleteMany({ userId: user.id });
		await this.db.apiKeys.deleteMany({ userId: user.id });
		await this.db.passkeys.deleteMany({ userId: user.id });
		return (await this.db.users.updateById(user.id, { emailVerified: true, passwordHash: null, totpEnabled: false, totpSecret: null, ...extra }))!;
	}
}
