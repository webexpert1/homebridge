import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { BanksService } from './banks.service';
import { BanksController } from './banks.controller';
import { BANK_PROVIDER } from './types/bank.types';
import { PaystackBankProvider } from './providers/paystack-bank.provider';

@Module({
  imports: [HttpModule],
  providers: [
    BanksService,
    {
      provide: BANK_PROVIDER,
      useClass: PaystackBankProvider,
    },
  ],
  controllers: [BanksController],
  exports: [BanksService]
})
export class BanksModule {}
