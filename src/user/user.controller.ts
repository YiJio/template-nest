// packages
import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
// db
import { DatabaseService } from '../db/database.service.js';
// auth
import { Protected } from '../auth/auth.guard.js';

@ApiTags('Users')
@Controller('user')
export class UserController {
	constructor(private readonly db: DatabaseService) {}

	// public profile only: never return email or auth fields for other people
	@Get('id/:uid')
	@Protected()
	async getUser(@Param('uid') uid: string) {
		const user = await this.db.users.findById(uid);
		if (!user) throw new NotFoundException('User not found.');
		return { user: { id: user.id, username: user.username, displayName: user.displayName } };
	}
}
