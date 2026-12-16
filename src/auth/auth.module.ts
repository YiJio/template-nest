// packages
import { Global, Module } from '@nestjs/common';
import { readdir } from 'node:fs/promises';
// lib
import { MailerService } from '../lib/mailer.service.js';
// auth
import { AuthController } from './auth.controller.js';
import { AuthGuard, authenticators, SessionGuard } from './auth.guard.js';
import type { AuthMethod } from './auth-method.js';
import { SessionService } from './session.service.js';
import { TokensService } from './tokens.service.js';
import { UsersService } from './users.service.js';

const loadMethods = async (): Promise<AuthMethod[]> => {
	const dir = new URL('./methods/', import.meta.url);
	// .ts under tests, .js once built; never the .d.ts files
	const files = (await readdir(dir)).filter((f) => /\.auth\.(ts|js)$/.test(f) && !f.endsWith('.d.ts')).sort();
	const loaded = await Promise.all(files.map(async (file) => (await import(new URL(file, dir).href)).default as AuthMethod));
	return loaded.filter((method) => method.isEnabled?.() ?? true);
};

const methods = await loadMethods();
authenticators.push(...methods.flatMap((m) => (m.authenticate ? [m.authenticate] : [])));

const shared = [SessionService, TokensService, UsersService, AuthGuard, SessionGuard];

@Global()
@Module({
	controllers: [AuthController, ...methods.flatMap((m) => m.controllers ?? [])],
	providers: [...shared, MailerService, ...methods.flatMap((m) => m.providers ?? [])],
	exports: shared,
})
export class AuthModule {}
