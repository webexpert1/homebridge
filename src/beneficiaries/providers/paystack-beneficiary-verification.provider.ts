import {
    BadGatewayException,
    Injectable,
    Logger,
  } from '@nestjs/common';
  import { HttpService } from '@nestjs/axios';
  import { firstValueFrom } from 'rxjs';
  
  import {
    BeneficiaryVerificationProvider,
  } from './beneficiary-verification.provider';
  
  import {
    VerifyBeneficiaryInput,
    VerifyBeneficiaryResult,
  } from '../types/beneficiary-verification.types';
  
  @Injectable()
  export class PaystackBeneficiaryVerificationProvider
    implements BeneficiaryVerificationProvider
  {
    private readonly logger =
      new Logger(
        PaystackBeneficiaryVerificationProvider.name,
      );
  
    private readonly baseUrl =
      process.env.PAYSTACK_BASE_URL ||
      'https://api.paystack.co';
  
    constructor(
      private readonly httpService: HttpService,
    ) {}
  
    async verifyAccount(
      input: VerifyBeneficiaryInput,
    ): Promise<VerifyBeneficiaryResult> {
      try {
        const response =
          await firstValueFrom(
            this.httpService.get(
              `${this.baseUrl}/bank/resolve`,
              {
                params: {
                  account_number:
                    input.accountNumber,
  
                  bank_code:
                    input.bankCode,
                },
  
                headers: {
                  Authorization:
                    `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
                },
              },
            ),
          );
  
        const data = response.data;
  
        if (!data?.status || !data?.data) {
          return {
            verified: false,
            message:
              data?.message ??
              'Unable to verify bank account',
          };
        }
  
        return {
          verified: true,
  
          accountName:
            data.data.account_name,
  
          accountNumber:
            data.data.account_number ??
            input.accountNumber,
  
          bankCode:
            input.bankCode,
  
          message:
            data.message ??
            'Account verified successfully',
        };
      } catch (error: any) {
        const status =
          error?.response?.status;
  
        const message =
          error?.response?.data?.message;
  
        this.logger.error(
          `Paystack account verification failed: ${message ?? error.message}`,
        );
  
        if (status === 400) {
          return {
            verified: false,
            message:
              message ??
              'Invalid bank account details',
          };
        }
  
        throw new BadGatewayException(
          'Bank account verification service is currently unavailable',
        );
      }
    }
  }