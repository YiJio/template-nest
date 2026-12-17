// email + password, hashed with argon2id
// packages
import { BadRequestException, Body, ConflictException, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import argon2 from 'argon2';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import type { Request, Response } from 'express';
// db
import { DatabaseService } from '../../db/database.service.js';
// auth
import { CurrentUser, ProtectedBySession } from '../auth.guard.js';
import type { AuthMethod } from '../auth-method.js';
import { SessionService } from '../session.service.js';
import { normalizeEmail, toPublicUser } from '../users.service.js';
// db
import type { User } from '../../db/types.js';

class SignupDto {
	@IsEmail()
	email: string;

	@Length(12, 128)
	password: string;

	@Matches(/^[a-zA-Z0-9._-]{3,32}$/)
	username: string;
}

class SigninDto {
	@IsEmail()
	email: string;

	@IsString()
	@MaxLength(128)
	password: string;
}

class LinkPasswordDto {
	@IsEmail()
	email: string;

	@Length(12, 128)
	password: string;
}

// verified against when the email is unknown, so timing does not reveal accounts
const dummyHash = await argon2.hash('not-a-real-password');

@ApiTags('Auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
class PasswordController {
	constructor(private readonly db: DatabaseService, private readonly sessions: SessionService) {}

	@Post('signup')
	async signup(@Body() body: SignupDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		const email = normalizeEmail(body.email);
		if (await this.db.users.findOne({ email })) throw new ConflictException('Email already in use.');
		if (await this.db.users.findOne({ username: body.username })) throw new ConflictException('Username already taken.');
		const passwordHash = await argon2.hash(body.password);
		const user = await this.db.users.create({ email, username: body.username, displayName: body.username, passwordHash, emailVerified: false });
		return this.sessions.issue(req, res, user);
	}

	// adds email + password to an account made with WeChat or Google
	@Post('password/link')
	@HttpCode(200)
	@ProtectedBySession()
	async link(@CurrentUser() current: User, @Body() body: LinkPasswordDto) {
		const email = normalizeEmail(body.email);
		if (current.passwordHash) throw new ConflictException('This account already has a password.');
		if (current.email && current.email !== email) throw new BadRequestException('Use the email already on this account.');
		const other = await this.db.users.findOne({ email });
		if (other && other.id !== current.id) throw new ConflictException('Email already in use by another account.');
		const user = await this.db.users.updateById(current.id, { email, passwordHash: await argon2.hash(body.password) });
		return { user: toPublicUser(user!) };
	}

	@Post('signin')
	@HttpCode(200)
	async signin(@Body() body: SigninDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		const user = await this.db.users.findOne({ email: normalizeEmail(body.email) });
		const ok = await argon2.verify(user?.passwordHash || dummyHash, body.password);
		if (!user?.passwordHash || !ok) throw new UnauthorizedException('Invalid email or password.');
		return this.sessions.completeSignIn(req, res, user);
	}
}

export default {
	controllers: [PasswordController],
	async confirmDelete(user: User, { password }: { password?: string }) {
		if (user.passwordHash && !(await argon2.verify(user.passwordHash, password || ''))) throw new UnauthorizedException('Wrong password.');
	},
} satisfies AuthMethod;
