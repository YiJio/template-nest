// WeChat sign-in for Mini Programs and mobile apps: the client gets a code, the server verifies it
// packages
import { Body, Controller, HttpCode, NotFoundException, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsString, Length } from 'class-validator';
import type { Request, Response } from 'express';
// db
import type { User } from '../../db/types.js';
// auth
import { CurrentUser, ProtectedBySession } from '../auth.guard.js';
import type { AuthMethod } from '../auth-method.js';
import { IdentitiesService } from '../identities.service.js';
import { SessionService } from '../session.service.js';
// lib
import { WeChatApi } from '../../lib/wechat.js';

class WeChatDto {
	@IsString()
	@Length(1, 512)
	code: string;
}

const hasEnv = (...names: string[]) => names.every((name) => process.env[name]);
const hasMini = () => hasEnv('WECHAT_MINI_APPID', 'WECHAT_MINI_SECRET');
const hasApp = () => hasEnv('WECHAT_APP_ID', 'WECHAT_APP_SECRET');

const mini = (code: string) => {
	if (!hasMini()) throw new NotFoundException('WeChat Mini Program login is not set up.');
	return WeChatApi.fromMiniProgram(code);
};
const app = (code: string) => {
	if (!hasApp()) throw new NotFoundException('WeChat app login is not set up.');
	return WeChatApi.fromMobileApp(code);
};

@ApiTags('Auth')
@UseGuards(ThrottlerGuard)
@Controller('auth/wechat')
class WeChatController {
	constructor(private readonly identities: IdentitiesService, private readonly sessions: SessionService) {}

	@Post('mini')
	@HttpCode(200)
	async signinMini(@Body() body: WeChatDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		return this.signin(await mini(body.code), req, res);
	}

	@Post('app')
	@HttpCode(200)
	async signinApp(@Body() body: WeChatDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
		return this.signin(await app(body.code), req, res);
	}

	@Post('mini/link')
	@HttpCode(200)
	@ProtectedBySession()
	async linkMini(@CurrentUser() user: User, @Body() body: WeChatDto) {
		await this.identities.link(user.id, await mini(body.code));
		return { success: true };
	}

	@Post('app/link')
	@HttpCode(200)
	@ProtectedBySession()
	async linkApp(@CurrentUser() user: User, @Body() body: WeChatDto) {
		await this.identities.link(user.id, await app(body.code));
		return { success: true };
	}

	private async signin(identities: Awaited<ReturnType<typeof mini>>, req: Request, res: Response) {
		const user = await this.identities.signIn(identities, { email: null, emailVerified: false, displayName: 'WeChat user' });
		return this.sessions.completeSignIn(req, res, user);
	}
}

export default {
	controllers: [WeChatController],
	isEnabled: () => hasMini() || hasApp(),
} satisfies AuthMethod;
