// packages
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
// config
import { env } from './config/env.js';
// app
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
// behind a host's proxy (Render, Railway, ...) so rate limits see real IPs
if (env.isProduction) app.set('trust proxy', 1);
app.useBodyParser('json', { limit: '5mb' });
setupApp(app);
await app.listen(env.PORT);
