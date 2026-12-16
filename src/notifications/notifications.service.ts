// import { Inject, Injectable } from '@nestjs/common';
// import {
//   EMAIL_PROVIDER,
//   EmailProvider,
// } from './email/email.provider';
// import { emailVerificationTemplate } from './email/templates/email-verification.template';

// @Injectable()
// export class NotificationsService {
//   constructor(
//     @Inject(EMAIL_PROVIDER)
//     private readonly emailProvider: EmailProvider,
//   ) {}

//   async sendEmailVerification(params: {
//     email: string;
//     firstName?: string | null;
//     token: string;
//   }) {
//     const verificationUrl =
//       `${process.env.FRONTEND_URL}/verify-email?token=${encodeURIComponent(params.token)}`;

//     const template =
//       emailVerificationTemplate({
//         firstName: params.firstName,
//         verificationUrl,
//       });

//     await this.emailProvider.sendEmail({
//       to: params.email,
//       subject: template.subject,
//       html: template.html,
//       text: template.text,
//     });
//   }
// }
import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

import { EMAIL_QUEUE } from './queues/email.queue';
import { emailVerificationTemplate } from './email/templates/email-verification.template';
import { passwordResetTemplate } from './email/templates/password-reset.template';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectQueue(EMAIL_QUEUE)
    private readonly emailQueue: Queue,
  ) {}

  async sendEmailVerification(params: {
    email: string;
    firstName?: string | null;
    token: string;
  }) {
    const verificationUrl =
      `${process.env.APP_URL}/api/v1/auth/verify-email?token=${encodeURIComponent(params.token)}`;

    const template =
      emailVerificationTemplate({
        firstName: params.firstName,
        verificationUrl,
      });

    await this.emailQueue.add(
      'verification',
      {
        email: params.email,
        subject: template.subject,
        html: template.html,
        text: template.text,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
  }

  async sendPasswordReset(params: {
    email: string;
    firstName?: string | null;
    token: string;
  }) {
    const resetUrl =
      `${process.env.APP_URL}/api/v1/auth/reset-password?token=${encodeURIComponent(params.token)}`;

    const template =
      passwordResetTemplate({
        firstName: params.firstName,
        resetUrl,
      });

    await this.emailQueue.add(
      'password-reset',
      {
        email: params.email,
        subject: template.subject,
        html: template.html,
        text: template.text,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
  }
}