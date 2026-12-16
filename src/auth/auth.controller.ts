// packages
import { Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
// db
import type { User } from '../db/types.js';
// auth
import { CurrentUser, Protected } from './auth.guard.js';
import { SessionService } from './session.service.js';
import { toPublicUser } from './users.service.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
	constructor(private readonly sessions: SessionService) {}

	@Get('me')
	@Protected()
	getMe(@CurrentUser() user: User) {
		return { user: toPublicUser(user) };
	}

	@Post('refresh')
	@HttpCode(200)
	refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
		return this.sessions.refresh(req, res);
	}

	@Post('signout')
	@HttpCode(200)
	signout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
		return this.sessions.end(req, res);
	}
}
