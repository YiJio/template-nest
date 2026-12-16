// plug in your email provider here (Resend, SES, SMTP, ...)
// packages
import { Injectable, Logger } from '@nestjs/common';
// config
import { env } from '../config/env.js';

@Injectable()
export class MailerService {
	private readonly logger = new Logger(MailerService.name);

	async send({ to, subject, text }: { to: string; subject: string; text: string }) {
		if (env.isProduction) throw new Error('No email provider configured in lib/mailer.service.ts');
		this.logger.log(`to=${to} subject="${subject}"\n${text}`);
	}
}
