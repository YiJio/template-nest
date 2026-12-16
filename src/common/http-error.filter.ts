// same error shape as the Express template: { error: string }
// packages
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
	private readonly logger = new Logger(HttpErrorFilter.name);

	catch(exception: any, host: ArgumentsHost) {
		const res = host.switchToHttp().getResponse<Response>();
		const status: number = exception instanceof HttpException ? exception.getStatus() : (exception?.status ?? 500);
		if (status >= 500) this.logger.error(exception?.stack ?? exception);
		const body = exception instanceof HttpException ? (exception.getResponse() as any) : exception;
		const message = [body?.message ?? body].flat().join(' ');
		res.status(status).json({ error: status >= 500 ? 'Internal server error.' : message });
	}
}
