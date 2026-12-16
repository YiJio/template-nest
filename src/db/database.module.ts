// packages
import { Global, Module } from '@nestjs/common';
// db
import { DatabaseService } from './database.service.js';

@Global()
@Module({
	providers: [DatabaseService],
	exports: [DatabaseService],
})
export class DatabaseModule {}
