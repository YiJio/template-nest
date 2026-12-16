// packages
import { Body, Controller, Delete, Get, HttpCode, Param, ParseEnumPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import type { Request, Response } from 'express';
// db
import { DatabaseService } from '../db/database.service.js';
import type { User } from '../db/types.js';
// auth
import { CurrentUser, Protected, ProtectedBySession } from './auth.guard.js';
import type { DeleteConfirmation } from './auth-method.js';
import { IdentitiesService } from './identities.service.js';
import { SessionService } from './session.service.js';
import { toPublicUser, UsersService } from './users.service.js';

// filled by auth.module from each method's confirmDelete()
export const deleteConfirmations: DeleteConfirmation[] = [];

enum Provider {
	google = 'google',
	wechat = 'wechat',
}

export class DeleteAccountDto {
	@IsOptional()
	@IsString()
	@MaxLength(128)
	password?: string;

	@IsOptional()
	@IsString()
	@MaxLength(10)
	code?: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
	constructor(
		private readonly db: DatabaseService,
		private readonly sessions: SessionService,
		private readonly users: UsersService,
		private readonly identities: IdentitiesService,
	) {}

	@Get('me')
	@Protected()
	getMe(@CurrentUser() user: User) {
		return { user: toPublicUser(user) };
	}

	// required by the app stores
	@Delete('me')
	@ProtectedBySession()
	@UseGuards(ThrottlerGuard)
	async deleteMe(@CurrentUser() user: User, @Body() body: DeleteAccountDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		for (const confirm of deleteConfirmations) await confirm(user, body, this.db);
		await this.users.deleteAccount(user.id);
		return this.sessions.end(req, res);
	}

	@Get('identities')
	@ProtectedBySession()
	async getIdentities(@CurrentUser() user: User) {
		return { providers: await this.identities.list(user.id) };
	}

	@Delete('identities/:provider')
	@ProtectedBySession()
	async unlink(@CurrentUser() user: User, @Param('provider', new ParseEnumPipe(Provider)) provider: Provider) {
		await this.identities.unlink(user, provider);
		return { success: true };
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
