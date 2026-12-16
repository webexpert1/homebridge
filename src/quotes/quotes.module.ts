import { Module } from '@nestjs/common';
import { QuotesController } from './quotes.controller';
import { QuotesService } from './quotes.service';
import { EXCHANGE_RATE_PROVIDER } from './providers/exchange-rate.provider';
import { FixedExchangeRateProvider } from './providers/fixed-exchange-rate.provider';
import { DatabaseModule } from 'src/database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [QuotesController],
  providers: [
    QuotesService,
    {
      provide: EXCHANGE_RATE_PROVIDER,
      useClass: FixedExchangeRateProvider,
    },
  ],
  exports: [QuotesService],
})
export class QuotesModule {}
