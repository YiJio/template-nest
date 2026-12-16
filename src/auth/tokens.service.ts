// one-time tokens: magic links, MFA steps, passkey challenges
// packages
import { Injectable } from '@nestjs/common';
// db
import { DatabaseService } from '../db/database.service.js';
import type { Token } from '../db/types.js';
// utils
import { CryptoUtil } from '../utils/crypto.util.js';

@Injectable()
export class TokensService {
	constructor(private readonly db: DatabaseService) {}

	async create(type: string, data: Partial<Token> = {}, minutes = 10, value = CryptoUtil.randomToken()) {
		const expiresAt = new Date(Date.now() + minutes * 60_000);
		await this.db.tokens.create({ type, hash: CryptoUtil.sha256(value), expiresAt, ...data });
		return value;
	}

	async consume(type: string, value: string): Promise<Token | null> {
		const token = await this.db.tokens.findOne({ type, hash: CryptoUtil.sha256(value) });
		// deleteById succeeds only once, so a token cannot be used twice
		if (!token || !(await this.db.tokens.deleteById(token.id))) return null;
		return token.expiresAt > new Date() ? token : null;
	}
}
