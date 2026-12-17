// two-factor codes from an authenticator app
// packages
import { BadRequestException, Body, ConflictException, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsString, Matches } from 'class-validator';
import type { Request, Response } from 'express';
import * as OTPAuth from 'otpauth';
// config
import { env } from '../../config/env.js';
// db
import { DatabaseService } from '../../db/database.service.js';
import type { User } from '../../db/types.js';
// auth
import { CurrentUser, ProtectedBySession } from '../auth.guard.js';
import type { AuthMethod } from '../auth-method.js';
import { SessionService } from '../session.service.js';
import { TokensService } from '../tokens.service.js';

class CodeDto {
	@Matches(/^\d{6}$/)
	code: string;
}

class VerifyDto extends CodeDto {
	@IsString()
	mfaToken: string;
}

const createTotp = (user: User, secret: string) => new OTPAuth.TOTP({ issuer: env.APP_NAME, label: user.email || user.username || user.id, secret: OTPAuth.Secret.fromBase32(secret) });

// returns false for wrong codes and for codes that were already used
const acceptCode = async (db: DatabaseService, user: User, value: string) => {
	const delta = createTotp(user, user.totpSecret!).validate({ token: value, window: 1 });
	if (delta === null) return false;
	const step = Math.floor(Date.now() / 30_000) + delta;
	if (step <= Number(user.totpLastStep || 0)) return false;
	await db.users.updateById(user.id, { totpLastStep: step });
	return true;
};

@ApiTags('Auth')
@Controller('auth/totp')
class TotpController {
	constructor(
		private readonly db: DatabaseService,
		private readonly sessions: SessionService,
		private readonly tokens: TokensService,
	) {}

	@Post('setup')
	@HttpCode(200)
	@ProtectedBySession()
	async setup(@CurrentUser() user: User) {
		if (user.totpEnabled) throw new ConflictException('Two-factor is already enabled.');
		const secret = new OTPAuth.Secret().base32;
		await this.db.users.updateById(user.id, { totpSecret: secret });
		return { secret, uri: createTotp(user, secret).toString() };
	}

	@Post('enable')
	@HttpCode(200)
	@ProtectedBySession()
	@UseGuards(ThrottlerGuard)
	async enable(@CurrentUser() user: User, @Body() body: CodeDto) {
		if (!user.totpSecret || !(await this.acceptCode(user, body.code))) throw new BadRequestException('Invalid code.');
		await this.db.users.updateById(user.id, { totpEnabled: true });
		return { success: true };
	}

	@Post('verify')
	@HttpCode(200)
	@UseGuards(ThrottlerGuard)
	async verify(@Body() body: VerifyDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		// the mfa token is single use: a wrong code means signing in again
		const found = await this.tokens.consume('mfa', body.mfaToken);
		const user = found ? await this.db.users.findById(found.userId!) : null;
		if (!user || !(await this.acceptCode(user, body.code))) throw new UnauthorizedException('Invalid code.');
		return this.sessions.issue(req, res, user);
	}

	private acceptCode(user: User, value: string) {
		return acceptCode(this.db, user, value);
	}
}

export default {
	controllers: [TotpController],
	async confirmDelete(user: User, { code }: { code?: string }, db: DatabaseService) {
		if (user.totpEnabled && !(await acceptCode(db, user, code || ''))) throw new UnauthorizedException('Enter a current two-factor code.');
	},
} satisfies AuthMethod;
