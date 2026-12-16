// packages
import { Controller, Get, Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
// modules
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './db/database.module.js';
import { ItemModule } from './item/item.module.js';
import { UserModule } from './user/user.module.js';

@Controller()
class HealthController {
	@Get()
	health() {
		return { status: 'ok' };
	}
}

@Module({
	imports: [
		// applied only where ThrottlerGuard is used (sign-in routes)
		ThrottlerModule.forRoot([{ ttl: 15 * 60_000, limit: 30 }]),
		DatabaseModule,
		AuthModule,
		ItemModule,
		UserModule,
	],
	controllers: [HealthController],
})
export class AppModule {}
