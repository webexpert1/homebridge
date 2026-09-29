import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import {
  EmailProvider,
  SendEmailOptions,
} from './email.provider';

@Injectable()
export class EmailService implements EmailProvider {
  private readonly logger = new Logger(EmailService.name);

  private readonly transporter =
    nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure:
        process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });

  async sendEmail(
    options: SendEmailOptions,
  ): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });

      this.logger.log(
        `Email sent to ${options.to}: ${options.subject}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${options.to}`,
        error instanceof Error
          ? error.stack
          : String(error),
      );

      throw error;
    }
  }
}