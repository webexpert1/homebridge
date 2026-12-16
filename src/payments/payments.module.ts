import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { PAYMENT_PROVIDER } from './providers/payment.provider';
import { PaystackPaymentProvider } from './providers/paystack-payment.provider';
import { FlutterwavePaymentProvider } from './providers/flutterwave-payment.provider';
import { MockPaymentProvider } from './providers/mock-payment.provider';
import { TransfersModule } from 'src/transfers/transfers.module';
import { HttpModule } from '@nestjs/axios';
import { DatabaseModule } from 'src/database/database.module';

@Module({
  imports: [DatabaseModule, HttpModule, TransfersModule],
  providers: [
    PaymentsService,
    PaystackPaymentProvider,
    FlutterwavePaymentProvider,
    MockPaymentProvider,
    {
      provide: PAYMENT_PROVIDER,
      useFactory: (
        config: ConfigService,
        paystack: PaystackPaymentProvider,
        flutterwave: FlutterwavePaymentProvider,
        mock: MockPaymentProvider,
      ) => {
        switch (config.get('PAYMENT_PROVIDER_NAME')) {
          case 'flutterwave': return flutterwave;
          case 'mock':        return mock;
          default:            return paystack;
        }
      },
      inject: [ConfigService, PaystackPaymentProvider, FlutterwavePaymentProvider, MockPaymentProvider],
    },
  ],
  exports: [PaymentsService],
  controllers: [PaymentsController],
})
export class PaymentsModule {}
