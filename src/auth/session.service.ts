// short-lived access token (JWT) + rotating refresh token (stored hashed)
// packages
import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { timingSafeEqual } from 'node:crypto';
// config
import { env } from '../config/env.js';
// db
import { DatabaseService } from '../db/database.service.js';
import type { User } from '../db/types.js';
// auth
import { TokensService } from './tokens.service.js';
import { toPublicUser } from './users.service.js';
// utils
import { CryptoUtil } from '../utils/crypto.util.js';

const ACCESS_MINUTES = 15;
const REFRESH_DAYS = 30;
const key = new TextEncoder().encode(env.JWT_SECRET);

const cookieOptions = (path: string, maxAge?: number): CookieOptions => ({
	httpOnly: true,
	secure: env.isProduction || env.COOKIE_SAMESITE === 'none',
	sameSite: env.COOKIE_SAMESITE,
	path,
	maxAge,
});

@Injectable()
export class SessionService {
	constructor(private readonly db: DatabaseService, private readonly tokens: TokensService) {}

	async verifyAccessToken(token: string): Promise<string | null> {
		try {
			const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'], audience: 'access' });
			return payload.sub ?? null;
		} catch {
			return null;
		}
	}

	async issue(req: Request, res: Response, user: User) {
		const secret = CryptoUtil.randomToken();
		const session = await this.db.sessions.create({
			userId: user.id,
			tokenHash: CryptoUtil.sha256(secret),
			revoked: false,
			expiresAt: new Date(Date.now() + REFRESH_DAYS * 86_400_000),
		});
		const accessToken = await new SignJWT()
			.setProtectedHeader({ alg: 'HS256' })
			.setSubject(user.id)
			.setAudience('access')
			.setIssuedAt()
			.setExpirationTime(`${ACCESS_MINUTES}m`)
			.sign(key);
		const refreshToken = `${session.id}.${secret}`;

		// clients without cookies (mobile apps, mini programs) send `x-token-transport: body`
		if (req.get('x-token-transport') === 'body') return { user: toPublicUser(user), accessToken, refreshToken };

		res.cookie('access_token', accessToken, cookieOptions('/', ACCESS_MINUTES * 60_000));
		res.cookie('refresh_token', refreshToken, cookieOptions('/api/auth', REFRESH_DAYS * 86_400_000));
		return { user: toPublicUser(user) };
	}

	// every primary sign-in ends here so two-factor cannot be skipped
	async completeSignIn(req: Request, res: Response, user: User) {
		if (!user.totpEnabled) return this.issue(req, res, user);
		const mfaToken = await this.tokens.create('mfa', { userId: user.id }, 5);
		return { mfaRequired: true, mfaToken };
	}

	private async readRefreshToken(req: Request) {
		const raw = req.cookies?.refresh_token || req.body?.refreshToken;
		if (typeof raw !== 'string') return null;
		const [id, secret] = raw.split('.');
		const session = id && secret ? await this.db.sessions.findById(id) : null;
		if (!session) return null;
		const valid = timingSafeEqual(Buffer.from(session.tokenHash), Buffer.from(CryptoUtil.sha256(secret)));
		return valid ? session : null;
	}

	async refresh(req: Request, res: Response) {
		const session = await this.readRefreshToken(req);
		if (!session || session.expiresAt < new Date()) throw new UnauthorizedException('Session expired.');
		const rotated = await this.db.sessions.updateById(session.id, { revoked: true }, { revoked: false });
		if (!rotated) {
			// an already-used refresh token was replayed: end every session for this user
			await this.db.sessions.deleteMany({ userId: session.userId });
			throw new UnauthorizedException('Session expired.');
		}
		const user = await this.db.users.findById(session.userId);
		if (!user) throw new UnauthorizedException('Session expired.');
		return this.issue(req, res, user);
	}

	async end(req: Request, res: Response) {
		const session = await this.readRefreshToken(req);
		if (session) await this.db.sessions.deleteById(session.id);
		res.clearCookie('access_token', cookieOptions('/'));
		res.clearCookie('refresh_token', cookieOptions('/api/auth'));
		return { success: true };
	}
}
