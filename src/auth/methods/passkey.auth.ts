// passkeys (WebAuthn): fingerprint / face / security key
// use @simplewebauthn/browser on the frontend
// packages
import { BadRequestException, Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import type { Request, Response } from 'express';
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

const rpID = new URL(env.CLIENT_URL).hostname;
const origin = new URL(env.CLIENT_URL).origin;

// the WebAuthn response is validated by the library
const readChallenge = (body: any): string => {
	try {
		return String(JSON.parse(Buffer.from(body.response.clientDataJSON, 'base64url').toString()).challenge);
	} catch {
		throw new BadRequestException('Invalid passkey response.');
	}
};

@ApiTags('Auth')
@Controller('auth/passkey')
class PasskeyController {
	constructor(
		private readonly db: DatabaseService,
		private readonly sessions: SessionService,
		private readonly tokens: TokensService,
	) {}

	@Post('register/options')
	@HttpCode(200)
	@ProtectedBySession()
	async registerOptions(@CurrentUser() user: User) {
		const existing = await this.db.passkeys.find({ userId: user.id });
		const options = await generateRegistrationOptions({
			rpName: env.APP_NAME,
			rpID,
			userName: user.email || user.username || user.id,
			excludeCredentials: existing.map((p) => ({ id: p.credentialId })),
			authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
		});
		await this.tokens.create('passkey-register', { userId: user.id }, 5, options.challenge);
		return options;
	}

	@Post('register/verify')
	@ProtectedBySession()
	async registerVerify(@CurrentUser() user: User, @Body() body: any) {
		const challenge = readChallenge(body);
		const found = await this.tokens.consume('passkey-register', challenge);
		if (!found || found.userId !== user.id) throw new BadRequestException('Registration expired.');
		const result = await verifyRegistrationResponse({ response: body, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID })
			.catch(() => { throw new BadRequestException('Passkey could not be verified.'); });
		if (!result.verified) throw new BadRequestException('Passkey could not be verified.');
		const { credential } = result.registrationInfo;
		await this.db.passkeys.create({ userId: user.id, credentialId: credential.id, publicKey: Buffer.from(credential.publicKey).toString('base64'), counter: credential.counter });
		return { success: true };
	}

	@Post('signin/options')
	@HttpCode(200)
	@UseGuards(ThrottlerGuard)
	async signinOptions() {
		const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' });
		await this.tokens.create('passkey-signin', {}, 5, options.challenge);
		return options;
	}

	@Post('signin/verify')
	@HttpCode(200)
	@UseGuards(ThrottlerGuard)
	async signinVerify(@Body() body: any, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		const challenge = readChallenge(body);
		const passkey = await this.db.passkeys.findOne({ credentialId: String(body.id) });
		if (!(await this.tokens.consume('passkey-signin', challenge)) || !passkey) throw new UnauthorizedException('Passkey sign-in failed.');
		const result = await verifyAuthenticationResponse({
			response: body,
			expectedChallenge: challenge,
			expectedOrigin: origin,
			expectedRPID: rpID,
			credential: { id: passkey.credentialId, publicKey: new Uint8Array(Buffer.from(passkey.publicKey, 'base64')), counter: Number(passkey.counter) },
		}).catch(() => { throw new UnauthorizedException('Passkey sign-in failed.'); });
		if (!result.verified) throw new UnauthorizedException('Passkey sign-in failed.');
		await this.db.passkeys.updateById(passkey.id, { counter: result.authenticationInfo.newCounter });
		// a verified passkey is already multi-factor, so no TOTP step
		return this.sessions.issue(req, res, (await this.db.users.findById(passkey.userId))!);
	}
}

export default { controllers: [PasskeyController] } satisfies AuthMethod;
