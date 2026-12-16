import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TransfersService } from './transfers.service';
import { TransfersController } from './transfers.controller';
import { BanksModule } from 'src/banks/banks.module';
import { HttpModule } from '@nestjs/axios';
import { TRANSFER_PROVIDER } from './providers/transfer.provider';
import { PaystackTransferProvider } from './providers/paystack-transfer.provider';
import { FlutterwaveTransferProvider } from './providers/flutterwave-transfer.provider';
import { MockTransferProvider } from './providers/mock-transfer.provider';
import { DatabaseModule } from 'src/database/database.module';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';

@Module({
  imports: [HttpModule, DatabaseModule, IdempotencyModule, BanksModule],
  providers: [
    TransfersService,
    PaystackTransferProvider,
    FlutterwaveTransferProvider,
    MockTransferProvider,
    {
      provide: TRANSFER_PROVIDER,
      useFactory: (
        config: ConfigService,
        paystack: PaystackTransferProvider,
        flutterwave: FlutterwaveTransferProvider,
        mock: MockTransferProvider,
      ) => {
        switch (config.get('TRANSFER_PROVIDER_NAME')) {
          case 'flutterwave': return flutterwave;
          case 'mock':        return mock;
          default:            return paystack;
        }
      },
      inject: [ConfigService, PaystackTransferProvider, FlutterwaveTransferProvider, MockTransferProvider],
    },
  ],
  controllers: [TransfersController],
  exports: [TransfersService],
})
export class TransfersModule {}
