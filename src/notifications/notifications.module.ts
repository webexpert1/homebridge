import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { EmailService } from './email/email.service';
import { EMAIL_PROVIDER } from './email/email.provider';
import { BullModule } from '@nestjs/bullmq';
import { EMAIL_QUEUE } from './queues/email.queue';
import { EmailProcessor } from './queues/email.processor';

@Module({
  imports: [
    BullModule.registerQueue({
      name: EMAIL_QUEUE,
    }),
  ],
  providers: [
    NotificationsService,
    EmailService,
    {
      provide: EMAIL_PROVIDER,
      useExisting: EmailService
    },
    EmailProcessor
  ],
  exports: [ NotificationsService ]
})
export class NotificationsModule {}
