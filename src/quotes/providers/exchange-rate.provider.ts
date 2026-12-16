export interface ExchangeRateProvider {
    getRate(
      from: string,
      to: string,
    ): Promise<string>;
  }
  
  export const EXCHANGE_RATE_PROVIDER =
    'EXCHANGE_RATE_PROVIDER';