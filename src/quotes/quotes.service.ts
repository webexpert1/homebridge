import {
    BadRequestException,
    Inject,
    Injectable,
  } from '@nestjs/common';
  
  import { randomUUID } from 'crypto';
  
  import { PrismaService } from '../database/prisma.service';
  
  import {
    EXCHANGE_RATE_PROVIDER,
    ExchangeRateProvider,
  } from './providers/exchange-rate.provider';
  
  import { CreateQuoteDto } from './dto/create-quote.dto';
  
  @Injectable()
  export class QuotesService {
    private readonly QUOTE_TTL_MINUTES = 10;
  
    constructor(
      private readonly prisma: PrismaService,
  
      @Inject(EXCHANGE_RATE_PROVIDER)
      private readonly exchangeRateProvider:
        ExchangeRateProvider,
    ) {}
  
    async create(
      userId: string,
      dto: CreateQuoteDto,
    ) {
      const sourceCurrency =
        dto.sourceCurrency.toUpperCase();
  
      const destinationCurrency =
        dto.destinationCurrency.toUpperCase();
  
      const sourceAmount =
        dto.sourceAmount;
  
      const exchangeRate =
        await this.exchangeRateProvider.getRate(
          sourceCurrency,
          destinationCurrency,
        );
  
      const destinationAmount =
        this.multiplyDecimal(
          sourceAmount,
          exchangeRate,
        );
  
      const feeAmount =
        this.calculateFee(
          sourceAmount,
          sourceCurrency,
        );
  
      const totalAmount =
        this.addDecimal(
          sourceAmount,
          feeAmount,
        );
  
      const expiresAt = new Date(
        Date.now() +
          this.QUOTE_TTL_MINUTES *
            60 *
            1000,
      );
  
      const reference =
        `QTE-${randomUUID()}`;
  
      return this.prisma.quote.create({
        data: {
          userId,
  
          reference,
  
          sourceCurrency,
  
          sourceAmount,
  
          destinationCurrency,
  
          destinationAmount,
  
          exchangeRate,
  
          feeAmount,
  
          feeCurrency:
            sourceCurrency,
  
          totalAmount,
  
          status: 'ACTIVE',
  
          expiresAt,
        },
      });
    }
  
    private calculateFee(
      amount: string,
      currency: string,
    ): string {
      switch (currency) {
        case 'GBP': return '2.00';
        case 'USD': return '2.00';
        case 'EUR': return '2.00';
        case 'NGN': return '500.00';
        default:
          throw new BadRequestException(
            `Unsupported currency: ${currency}`,
          );
      }
    }
  
    private multiplyDecimal(
      a: string,
      b: string,
    ): string {
      const result =
        Number(a) * Number(b);
  
      return result.toFixed(2);
    }
  
    private addDecimal(
      a: string,
      b: string,
    ): string {
      const result =
        Number(a) + Number(b);
  
      return result.toFixed(2);
    }
  }