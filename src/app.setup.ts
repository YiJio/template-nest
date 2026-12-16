// shared by main.ts and the tests so both run the same app
// packages
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
// config
import { env } from './config/env.js';
// common
import { checkOrigin } from './common/check-origin.middleware.js';
import { HttpErrorFilter } from './common/http-error.filter.js';

export function setupApp(app: INestApplication) {
	app.use(helmet());
	app.use(cookieParser());
	app.use(checkOrigin);
	app.enableCors({ origin: env.CLIENT_URL, credentials: true });
	app.setGlobalPrefix('api');
	app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
	app.useGlobalFilters(new HttpErrorFilter());
	app.enableShutdownHooks();

	// API docs are hidden in production unless you turn them on
	if (!env.isProduction || process.env.ENABLE_DOCS === 'true') {
		const config = new DocumentBuilder()
			.setTitle(env.APP_NAME)
			.setVersion('1.0.0')
			.addBearerAuth()
			.addCookieAuth('access_token')
			.addApiKey({ type: 'apiKey', in: 'header', name: 'x-api-key' }, 'api-key')
			.build();
		SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config), { jsonDocumentUrl: 'api/openapi.json' });
	}
}
