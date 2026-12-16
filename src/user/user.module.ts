// packages
import { Module } from '@nestjs/common';
// user
import { UserController } from './user.controller.js';

@Module({
	controllers: [UserController],
})
export class UserModule {}
