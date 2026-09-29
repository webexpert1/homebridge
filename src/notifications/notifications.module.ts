import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { EmailService } from './email/email.service';
import { EMAIL_PROVIDER } from './email/email.provider';

@Module({
  providers: [
    NotificationsService,
    EmailService,
    {
      provide: EMAIL_PROVIDER,
      useExisting: EmailService
    }
  ],
  exports: [ NotificationsService ]
})
export class NotificationsModule {}
