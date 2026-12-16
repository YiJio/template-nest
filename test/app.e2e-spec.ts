// runs against the in-memory database: npm test
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';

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
});
