// packages
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
// config
import { env } from '../config/env.js';
// db
import type { Driver, Repository } from './repository.js';
import type { ApiKey, Identity, Item, Passkey, Session, Token, User } from './types.js';

// delete a driver folder (and uninstall its package) if you don't need it
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
	users!: Repository<User>;
	sessions!: Repository<Session>;
	tokens!: Repository<Token>;
	apiKeys!: Repository<ApiKey>;
	passkeys!: Repository<Passkey>;
	items!: Repository<Item>;
	identities!: Repository<Identity>;

	private driver!: Driver;

	async onModuleInit() {
		// a full URL works both built (.js) and under tests (.ts)
		const ext = import.meta.url.endsWith('.ts') ? 'ts' : 'js';
		const url = new URL(`./${env.DB_DRIVER}/${env.DB_DRIVER}.driver.${ext}`, import.meta.url);
		const module = await import(url.href);
		this.driver = module.default as Driver;
		await this.driver.connect();
		this.users = this.driver.createRepository<User>('users');
		this.sessions = this.driver.createRepository<Session>('sessions');
		this.tokens = this.driver.createRepository<Token>('tokens');
		this.apiKeys = this.driver.createRepository<ApiKey>('apiKeys');
		this.passkeys = this.driver.createRepository<Passkey>('passkeys');
		this.items = this.driver.createRepository<Item>('items');
		this.identities = this.driver.createRepository<Identity>('identities');
	}

	async onModuleDestroy() {
		await this.driver?.disconnect();
	}
}
