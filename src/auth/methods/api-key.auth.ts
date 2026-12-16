// API keys for scripts and server-to-server calls: send `x-api-key`
// packages
import { Body, Controller, Delete, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Length } from 'class-validator';
// db
import { DatabaseService } from '../../db/database.service.js';
import type { User } from '../../db/types.js';
// auth
import { CurrentUser, ProtectedBySession } from '../auth.guard.js';
import type { AuthMethod } from '../auth-method.js';
// utils
import { CryptoUtil } from '../../utils/crypto.util.js';

class CreateApiKeyDto {
	@Length(1, 64)
	name: string;
}

@ApiTags('Auth')
@Controller('auth/api-keys')
class ApiKeyController {
	constructor(private readonly db: DatabaseService) {}

	@Post()
	@ProtectedBySession()
	async create(@CurrentUser() user: User, @Body() body: CreateApiKeyDto) {
		const key = `sk_${CryptoUtil.randomToken()}`;
		const created = await this.db.apiKeys.create({ userId: user.id, name: body.name, hash: CryptoUtil.sha256(key) });
		return { id: created.id, name: created.name, key };
	}

	@Delete(':id')
	@ProtectedBySession()
	async remove(@CurrentUser() user: User, @Param('id') id: string) {
		const found = await this.db.apiKeys.findById(id);
		if (!found || found.userId !== user.id) throw new NotFoundException('API key not found.');
		await this.db.apiKeys.deleteById(found.id);
		return { success: true };
	}
}

export default {
	controllers: [ApiKeyController],
	async authenticate(req, db) {
		const value = req.get('x-api-key');
		if (!value) return null;
		return (await db.apiKeys.findOne({ hash: CryptoUtil.sha256(value) }))?.userId ?? null;
	},
} satisfies AuthMethod;
