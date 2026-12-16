// packages
import 'dotenv/config';
import { randomBytes } from 'node:crypto';

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

const required = (name: string, fallback: string): string => {
	const value = process.env[name];
	if (value) return value;
	if (isProduction) throw new Error(`Missing required env variable: ${name}`);
	return fallback;
};

export const env = {
	NODE_ENV,
	isProduction,
	PORT: Number(process.env.PORT) || 5000,
	APP_NAME: process.env.APP_NAME || 'PROJECT',
	CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
	// 'lax' for same-site frontends, 'none' if the frontend is on another site
	COOKIE_SAMESITE: (process.env.COOKIE_SAMESITE || 'lax') as 'lax' | 'strict' | 'none',
	DB_DRIVER: process.env.DB_DRIVER || 'memory',
	// random in development, so sessions reset on restart until you set one
	JWT_SECRET: required('JWT_SECRET', randomBytes(32).toString('hex')),
};

if (env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
