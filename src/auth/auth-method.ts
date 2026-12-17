// packages
import type { Provider, Type } from '@nestjs/common';
// auth
import type { Authenticator } from './auth.guard.js';
// db
import type { DatabaseService } from '../db/database.service.js';
import type { User } from '../db/types.js';

/*

every file in auth/methods named *.auth.ts is loaded automatically and
default-exports an AuthMethod. to remove a method, delete its file.

*/
// throws to block account deletion
export type DeleteConfirmation = (user: User, body: { password?: string; code?: string }, db: DatabaseService) => Promise<void>;

export interface AuthMethod {
	controllers?: Type[];
	providers?: Provider[];
	authenticate?: Authenticator;
	confirmDelete?: DeleteConfirmation;
	isEnabled?: () => boolean;
}
