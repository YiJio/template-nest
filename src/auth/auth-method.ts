// packages
import type { Provider, Type } from '@nestjs/common';
// auth
import type { Authenticator } from './auth.guard.js';

/*

every file in auth/methods named *.auth.ts is loaded automatically and
default-exports an AuthMethod. to remove a method, delete its file.

*/
export interface AuthMethod {
	controllers?: Type[];
	providers?: Provider[];
	authenticate?: Authenticator;
	isEnabled?: () => boolean;
}
