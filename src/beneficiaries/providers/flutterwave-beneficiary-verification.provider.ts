import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

import { BeneficiaryVerificationProvider } from './beneficiary-verification.provider';
import {
  VerifyBeneficiaryInput,
  VerifyBeneficiaryResult,
} from '../types/beneficiary-verification.types';

@Injectable()
export class FlutterwaveBeneficiaryVerificationProvider
  implements BeneficiaryVerificationProvider
{
  private readonly logger = new Logger(
    FlutterwaveBeneficiaryVerificationProvider.name,
  );
  private readonly baseUrl = 'https://api.flutterwave.com/v3';

  constructor(private readonly httpService: HttpService) {}

  async verifyAccount(
    input: VerifyBeneficiaryInput,
  ): Promise<VerifyBeneficiaryResult> {
    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/accounts/resolve`,
          {
            account_number: input.accountNumber,
            account_bank: input.bankCode,
          },
          {
            headers: {
              Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
              'Content-Type': 'application/json',
            },
          },
        ),
      );

      const data = response.data;

      if (data?.status !== 'success' || !data?.data) {
        return {
          verified: false,
          message: data?.message ?? 'Unable to verify bank account',
        };
      }

      return {
        verified: true,
        accountName: data.data.account_name,
        accountNumber: data.data.account_number ?? input.accountNumber,
        bankCode: input.bankCode,
        message: 'Account verified successfully',
      };
    } catch (error: any) {
      const status = error?.response?.status;
      const message = error?.response?.data?.message;

      this.logger.error(
        `Flutterwave account verification failed: ${message ?? error.message}`,
      );

      if (status === 400) {
        return {
          verified: false,
          message: message ?? 'Invalid bank account details',
        };
      }

      throw new BadGatewayException(
        'Bank account verification service is currently unavailable',
      );
    }
  }
}
