// passwordless sign-in link sent by email
// packages
import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsEmail, IsString } from 'class-validator';
import type { Request, Response } from 'express';
// config
import { env } from '../../config/env.js';
// lib
import { MailerService } from '../../lib/mailer.service.js';
// auth
import type { AuthMethod } from '../auth-method.js';
import { SessionService } from '../session.service.js';
import { TokensService } from '../tokens.service.js';
import { normalizeEmail, UsersService } from '../users.service.js';

class MagicLinkDto {
	@IsEmail()
	email: string;
}

class MagicLinkVerifyDto {
	@IsString()
	token: string;
}

@ApiTags('Auth')
@UseGuards(ThrottlerGuard)
@Controller('auth/magic-link')
class MagicLinkController {
	constructor(
		private readonly tokens: TokensService,
		private readonly users: UsersService,
		private readonly sessions: SessionService,
		private readonly mailer: MailerService,
	) {}

	@Post()
	@HttpCode(200)
	async send(@Body() body: MagicLinkDto) {
		const email = normalizeEmail(body.email);
		const token = await this.tokens.create('magic-link', { email }, 15);
		// the frontend page at this URL should POST the token to /magic-link/verify
		await this.mailer.send({ to: email, subject: `Sign in to ${env.APP_NAME}`, text: `${env.CLIENT_URL}/auth/verify?token=${token}` });
		return { success: true };
	}

	@Post('verify')
	@HttpCode(200)
	async verify(@Body() body: MagicLinkVerifyDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		const found = await this.tokens.consume('magic-link', body.token);
		if (!found) throw new UnauthorizedException('This link is invalid or expired.');
		return this.sessions.completeSignIn(req, res, await this.users.findOrCreateVerified(found.email!));
	}
}

export default { controllers: [MagicLinkController] } satisfies AuthMethod;
