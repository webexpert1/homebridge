import { Module } from '@nestjs/common';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';
import { PaystackWebhookProvider } from './providers/paystack-webhook.provider';
import { PrismaService } from 'src/database/prisma.service';
import { TransfersModule } from 'src/transfers/transfers.module';
import { PaymentsModule } from 'src/payments/payments.module';
import { DatabaseModule } from 'src/database/database.module';

@Module({
  imports: [
    DatabaseModule,
    PaymentsModule,
    TransfersModule,
  ],
  controllers: [WebhooksController],
  
  providers: [
    WebhooksService,
    PrismaService,
    PaystackWebhookProvider,
  ],

  exports: [
    WebhooksService,
  ],
})
export class WebhooksModule {}
