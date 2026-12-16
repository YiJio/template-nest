// packages
import { createHash, randomBytes } from 'node:crypto';

export const CryptoUtil = {
	randomToken(bytes = 32) {
		return randomBytes(bytes).toString('base64url');
	},
	// for high-entropy tokens only; passwords use argon2
	sha256(value: string) {
		return createHash('sha256').update(value).digest('hex');
	},
}
