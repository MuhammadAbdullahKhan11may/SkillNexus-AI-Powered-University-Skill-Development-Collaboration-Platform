import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';

/** Delivery abstraction for password-reset e-mails. Swap the provider for a real e-mail service later. */
export interface PasswordResetMailer {
  sendPasswordReset(email: string, resetUrl: string): Promise<void>;
}

export const PASSWORD_RESET_MAILER = Symbol('PASSWORD_RESET_MAILER');

/**
 * Development-safe default: no e-mail provider and no credentials. Outside
 * production the reset link is written to the server log so the flow can be
 * tested locally; in production the link is never logged.
 */
@Injectable()
export class LoggingPasswordResetMailer implements PasswordResetMailer {
  private readonly logger = new Logger('PasswordResetMailer');

  constructor(private readonly config: AppConfigService) {}

  sendPasswordReset(email: string, resetUrl: string): Promise<void> {
    if (this.config.isProduction) {
      this.logger.warn('No e-mail provider is configured; a password-reset e-mail was not sent.');
    } else {
      this.logger.log(`[dev only] Password reset link for ${email}: ${resetUrl}`);
    }
    return Promise.resolve();
  }
}
