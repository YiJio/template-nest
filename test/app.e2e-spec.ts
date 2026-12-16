// runs against the in-memory database: npm test
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';

// hoisted: auth methods decide whether they are enabled as soon as the app is imported
vi.hoisted(() => {
	process.env.WECHAT_MINI_APPID = 'test-appid';
	process.env.WECHAT_MINI_SECRET = 'test-secret';
});

// stands in for WeChat: the code "alice" signs in as openid "alice"
const realFetch = globalThis.fetch;
globalThis.fetch = (url, options) => {
	if (!String(url).startsWith('https://api.weixin.qq.com/')) return realFetch(url, options);
	const openid = new URL(String(url)).searchParams.get('js_code');
	return Promise.resolve(Response.json({ openid, unionid: `union-${openid}`, session_key: 'unused' }));
};

const account = { email: 'test@example.com', password: 'a-long-test-password', username: 'tester' };

describe('API', () => {
	let app: INestApplication;

	beforeAll(async () => {
		const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
		app = module.createNestApplication();
		setupApp(app);
		await app.init();
	});

	afterAll(() => app.close());

	const post = (path: string, body: object, token?: string) => {
		const req = request(app.getHttpServer()).post(path).set('x-token-transport', 'body');
		if (token) req.set('authorization', `Bearer ${token}`);
		return req.send(body);
	};

	it('signup, CRUD, API key and refresh rotation', async () => {
		const signup = await post('/api/auth/signup', account).expect(201);
		const token = signup.body.accessToken;
		const http = app.getHttpServer();

		const created = await post('/api/items', { title: 'First' }, token).expect(201);
		const path = `/api/items/${created.body.item.id}`;
		const patched = await request(http).patch(path).set('authorization', `Bearer ${token}`).send({ title: 'Renamed' }).expect(200);
		expect(patched.body.item.title).toBe('Renamed');

		const apiKey = await post('/api/auth/api-keys', { name: 'ci' }, token).expect(201);
		await request(http).get(path).set('x-api-key', apiKey.body.key).expect(200);
		await request(http).post('/api/auth/api-keys').set('x-api-key', apiKey.body.key).send({ name: 'x' }).expect(403);

		const { refreshToken } = signup.body;
		const rotated = await post('/api/auth/refresh', { refreshToken }).expect(200);
		await post('/api/auth/refresh', { refreshToken }).expect(401);
		await post('/api/auth/refresh', { refreshToken: rotated.body.refreshToken }).expect(401);
	});

	it('rejects bad input', async () => {
		await request(app.getHttpServer()).get('/api/items').expect(401);
		const bad = await post('/api/auth/signup', { email: 'nope' }).expect(400);
		expect(typeof bad.body.error).toBe('string');
		await post('/api/auth/signin', { email: account.email, password: 'wrong' }).expect(401);
	});

	it('publishes API docs', async () => {
		const docs = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
		expect(docs.body.paths['/api/items/{id}'].patch).toBeDefined();
	});

	it('binds WeChat to one account only, then deletes the account', async () => {
		const http = app.getHttpServer();
		const signin = await post('/api/auth/signin', { email: account.email, password: account.password }).expect(200);
		const token = signin.body.accessToken;
		const as = (value: string) => ({ authorization: `Bearer ${value}` });

		await post('/api/auth/wechat/mini/link', { code: 'alice' }, token).expect(200);
		expect((await request(http).get('/api/auth/identities').set(as(token))).body.providers).toEqual(['wechat']);
		expect((await post('/api/auth/wechat/mini', { code: 'alice' }).expect(200)).body.user.id).toBe(signin.body.user.id);

		const bob = await post('/api/auth/wechat/mini', { code: 'bob' }).expect(200);
		expect(bob.body.user.email).toBeNull();
		await post('/api/auth/wechat/mini/link', { code: 'bob' }, token).expect(409);

		const bobToken = bob.body.accessToken;
		await request(http).delete('/api/auth/identities/wechat').set(as(bobToken)).expect(409);
		await post('/api/auth/password/link', { email: account.email, password: account.password }, bobToken).expect(409);
		await post('/api/auth/password/link', { email: 'bob@example.com', password: account.password }, bobToken).expect(200);
		await request(http).delete('/api/auth/identities/wechat').set(as(bobToken)).expect(200);

		await request(http).delete('/api/auth/me').set(as(token)).send({ password: 'wrong' }).expect(401);
		await request(http).delete('/api/auth/me').set(as(token)).send({ password: account.password }).expect(200);
		await request(http).get('/api/auth/me').set(as(token)).expect(401);
		expect((await post('/api/auth/wechat/mini', { code: 'alice' }).expect(200)).body.user.id).not.toBe(signin.body.user.id);
	});
});
