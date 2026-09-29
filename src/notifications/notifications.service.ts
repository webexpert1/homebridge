import { Inject, Injectable } from '@nestjs/common';
import {
  EMAIL_PROVIDER,
  EmailProvider,
} from './email/email.provider';
import { emailVerificationTemplate } from './email/templates/email-verification.template';

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(EMAIL_PROVIDER)
    private readonly emailProvider: EmailProvider,
  ) {}

  async sendEmailVerification(params: {
    email: string;
    firstName?: string | null;
    token: string;
  }) {
    const verificationUrl =
      `${process.env.FRONTEND_URL}/verify-email?token=${encodeURIComponent(params.token)}`;

    const template =
      emailVerificationTemplate({
        firstName: params.firstName,
        verificationUrl,
      });

    await this.emailProvider.sendEmail({
      to: params.email,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });
  }
}