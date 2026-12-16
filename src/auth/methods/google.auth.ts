// "Sign in with Google": the frontend gets an ID token, the server verifies it
// packages
import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsString } from 'class-validator';
import type { Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
// auth
import type { AuthMethod } from '../auth-method.js';
import { SessionService } from '../session.service.js';
import { UsersService } from '../users.service.js';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

class GoogleDto {
	@IsString()
	idToken: string;
}

@ApiTags('Auth')
@UseGuards(ThrottlerGuard)
@Controller('auth/google')
class GoogleController {
	constructor(private readonly users: UsersService, private readonly sessions: SessionService) {}

	@Post()
	@HttpCode(200)
	async signin(@Body() body: GoogleDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		const { payload } = await jwtVerify(body.idToken, googleKeys, {
			issuer: ['https://accounts.google.com', 'accounts.google.com'],
			audience: process.env.GOOGLE_CLIENT_ID,
		}).catch(() => { throw new UnauthorizedException('Invalid Google token.'); });
		if (!payload.email_verified) throw new UnauthorizedException('Google email is not verified.');
		const user = await this.users.findOrCreateVerified(payload.email as string, { googleId: payload.sub });
		return this.sessions.completeSignIn(req, res, user);
	}
}

export default {
	controllers: [GoogleController],
	isEnabled: () => Boolean(process.env.GOOGLE_CLIENT_ID),
} satisfies AuthMethod;
