// packages
import { applyDecorators, CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiSecurity } from '@nestjs/swagger';
import type { Request } from 'express';
// db
import { DatabaseService } from '../db/database.service.js';
import type { User } from '../db/types.js';
// auth
import { SessionService } from './session.service.js';

export type AuthRequest = Request & { user: User; authType: 'session' | 'other' };

// auth methods add their own ways of identifying a request (e.g. API keys)
export type Authenticator = (req: Request, db: DatabaseService) => Promise<string | null>;
export const authenticators: Authenticator[] = [];

@Injectable()
export class AuthGuard implements CanActivate {
	constructor(private readonly db: DatabaseService, private readonly sessions: SessionService) {}

	async canActivate(context: ExecutionContext) {
		const req = context.switchToHttp().getRequest<AuthRequest>();
		const token = req.get('authorization')?.match(/^Bearer (.+)$/)?.[1] || req.cookies?.access_token;

		let userId = token ? await this.sessions.verifyAccessToken(token) : null;
		if (userId) req.authType = 'session';

		for (const authenticate of authenticators) {
			if (userId) break;
			userId = await authenticate(req, this.db);
			if (userId) req.authType = 'other';
		}

		const user = userId ? await this.db.users.findById(userId) : null;
		if (!user) throw new UnauthorizedException('Unauthorized.');
		req.user = user;
		return true;
	}
}

// for account security settings: a signed-in person, not an API key
@Injectable()
export class SessionGuard implements CanActivate {
	canActivate(context: ExecutionContext) {
		if (context.switchToHttp().getRequest<AuthRequest>().authType !== 'session') throw new ForbiddenException('Sign in to do this.');
		return true;
	}
}

export const Protected = () => applyDecorators(UseGuards(AuthGuard), ApiBearerAuth(), ApiCookieAuth(), ApiSecurity('api-key'));
export const ProtectedBySession = () => applyDecorators(UseGuards(AuthGuard, SessionGuard), ApiBearerAuth(), ApiCookieAuth());

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthRequest>().user);
