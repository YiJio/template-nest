// types
import type { Row } from './repository.js';

export interface User extends Row {
	email: string;
	username?: string | null;
	displayName?: string | null;
	passwordHash?: string | null;
	googleId?: string | null;
	emailVerified: boolean;
	totpSecret?: string | null;
	totpEnabled?: boolean;
	totpLastStep?: number;
}

export interface Session extends Row { userId: string; tokenHash: string; revoked: boolean; expiresAt: Date; }
export interface Token extends Row { type: string; hash: string; userId?: string | null; email?: string | null; expiresAt: Date; }
export interface ApiKey extends Row { userId: string; name: string; hash: string; }
export interface Passkey extends Row { userId: string; credentialId: string; publicKey: string; counter: number; }
export interface Item extends Row { ownerId: string; title: string; description?: string; }
