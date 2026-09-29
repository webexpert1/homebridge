import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

import { EMAIL_QUEUE } from './email.queue';
import { EmailService } from '../email/email.service';

@Processor(EMAIL_QUEUE)
export class EmailProcessor extends WorkerHost {
  constructor(
    private readonly emailService: EmailService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case 'verification':
        await this.emailService.sendEmail({
          to: job.data.email,
          subject: job.data.subject,
          html: job.data.html,
          text: job.data.text,
        });
        break;

      case 'password-reset':
        await this.emailService.sendEmail({
          to: job.data.email,
          subject: job.data.subject,
          html: job.data.html,
          text: job.data.text,
        });
        break;

      default:
        throw new Error(
          `Unknown email job: ${job.name}`,
        );
    }
  }
}