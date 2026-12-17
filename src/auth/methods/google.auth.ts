// "Sign in with Google": the frontend gets an ID token, the server verifies it
// packages
import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsString } from 'class-validator';
import type { Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
// auth
import { CurrentUser, ProtectedBySession } from '../auth.guard.js';
import type { AuthMethod } from '../auth-method.js';
import { IdentitiesService } from '../identities.service.js';
import { SessionService } from '../session.service.js';
import { UsersService } from '../users.service.js';
// db
import type { User } from '../../db/types.js';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

class GoogleDto {
	@IsString()
	idToken: string;
}

const verifyGoogle = async (idToken: string) => {
	const { payload } = await jwtVerify(idToken, googleKeys, {
		issuer: ['https://accounts.google.com', 'accounts.google.com'],
		audience: process.env.GOOGLE_CLIENT_ID,
	}).catch(() => { throw new UnauthorizedException('Invalid Google token.'); });
	if (!payload.email_verified) throw new UnauthorizedException('Google email is not verified.');
	return { email: payload.email as string, identities: [{ provider: 'google', providerId: payload.sub! }] };
};

@ApiTags('Auth')
@UseGuards(ThrottlerGuard)
@Controller('auth/google')
class GoogleController {
	constructor(
		private readonly users: UsersService,
		private readonly sessions: SessionService,
		private readonly identities: IdentitiesService,
	) {}

	@Post()
	@HttpCode(200)
	async signin(@Body() body: GoogleDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		const { email, identities } = await verifyGoogle(body.idToken);
		let user = await this.identities.findUser(identities);
		if (!user) {
			user = await this.users.findOrCreateVerified(email);
			await this.identities.link(user.id, identities);
		}
		return this.sessions.completeSignIn(req, res, user);
	}

	@Post('link')
	@HttpCode(200)
	@ProtectedBySession()
	async link(@CurrentUser() user: User, @Body() body: GoogleDto) {
		await this.identities.link(user.id, (await verifyGoogle(body.idToken)).identities);
		return { success: true };
	}
}

export default {
	controllers: [GoogleController],
	isEnabled: () => Boolean(process.env.GOOGLE_CLIENT_ID),
} satisfies AuthMethod;
