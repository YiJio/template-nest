// CSRF protection: cookie-based writes must come from our own frontend
// packages
import type { NextFunction, Request, Response } from 'express';
// config
import { env } from '../config/env.js';

const SAFE = ['GET', 'HEAD', 'OPTIONS'];

export const checkOrigin = (req: Request, res: Response, next: NextFunction) => {
	const origin = req.get('origin');
	const usesCookies = Boolean(req.cookies?.access_token || req.cookies?.refresh_token);
	const allowed = [new URL(env.CLIENT_URL).origin, `${req.protocol}://${req.get('host')}`];
	if (!SAFE.includes(req.method) && usesCookies && origin && !allowed.includes(origin)) {
		return res.status(403).json({ error: 'Origin not allowed.' });
	}
	next();
};
