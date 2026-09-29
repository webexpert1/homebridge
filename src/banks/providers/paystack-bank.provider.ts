import {
    BadGatewayException,
    Injectable,
    Logger,
  } from '@nestjs/common';
  import { HttpService } from '@nestjs/axios';
  import { firstValueFrom } from 'rxjs';
  
  import { Bank } from '../types/bank.types';
  import { BankProvider } from './bank.provider';
  
  @Injectable()
  export class PaystackBankProvider implements BankProvider {
    private readonly logger =
      new Logger(PaystackBankProvider.name);
  
    private readonly baseUrl =
      process.env.PAYSTACK_BASE_URL ||
      'https://api.paystack.co';
  
    constructor(
      private readonly httpService: HttpService,
    ) {}
  
    async getBanks(): Promise<Bank[]> {
      try {
        const response = await firstValueFrom(
          this.httpService.get(
            `${this.baseUrl}/bank`,
            {
              params: {
                currency: 'NGN',
              },
              headers: {
                Authorization:
                  `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
              },
            },
          ),
        );
  
        const data = response.data;
  
        if (!data?.status || !Array.isArray(data.data)) {
          throw new BadGatewayException(
            'Unable to retrieve banks',
          );
        }
  
        return data.data
          .filter(
            (bank: any) =>
              bank.country === 'Nigeria' &&
              bank.currency === 'NGN' &&
              bank.active &&
              !bank.is_deleted,
          )
          .map(
            (bank: any): Bank => ({
              name: bank.name,
              code: bank.code,
              slug: bank.slug,
              longcode: bank.longcode,
              active: bank.active,
              country: bank.country,
              currency: bank.currency,
              type: bank.type,
            }),
          );
      } catch (error: any) {
        this.logger.error(
          `Failed to retrieve banks: ${error?.message}`,
        );
  
        if (error instanceof BadGatewayException) {
          throw error;
        }
  
        throw new BadGatewayException(
          'Bank service is currently unavailable',
        );
      }
    }
  }