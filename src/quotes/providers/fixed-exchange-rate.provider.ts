import {
    BadRequestException,
    Injectable,
  } from '@nestjs/common';
  
  import { ExchangeRateProvider } from './exchange-rate.provider';
  
  @Injectable()
  export class FixedExchangeRateProvider
    implements ExchangeRateProvider
  {
    private readonly rates: Record<string, string> = {
      'GBP_NGN': '2010.00',
      'USD_NGN': '1500.00',
      'EUR_NGN': '1750.00',
      'NGN_NGN': '1.00',
    };
  
    async getRate(
      from: string,
      to: string,
    ): Promise<string> {
      const key = `${from}_${to}`;
  
      const rate = this.rates[key];
  
      if (!rate) {
        throw new BadRequestException(
          `Exchange rate unavailable for ${from}/${to}`,
        );
      }
  
      return rate;
    }
  }