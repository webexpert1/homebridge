import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import Decimal from 'decimal.js';

import {
  CreateRecipientInput,
  CreateRecipientResult,
  InitiateTransferInput,
  InitiateTransferResult,
  TransferProvider,
} from './transfer.provider';

@Injectable()
export class FlutterwaveTransferProvider implements TransferProvider {
  private readonly logger = new Logger(FlutterwaveTransferProvider.name);
  private readonly baseUrl = 'https://api.flutterwave.com/v3';

  constructor(private readonly httpService: HttpService) {}

  private get headers() {
    return {
      Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
      'Content-Type': 'application/json',
    };
  }

  async createRecipient(
    input: CreateRecipientInput,
  ): Promise<CreateRecipientResult> {
    // Flutterwave does not have a separate recipient creation step —
    // account details are passed directly at transfer time.
    // We encode them into a composite code so the interface contract is met.
    return {
      recipientCode: `flw_${input.accountNumber}_${input.bankCode}`,
    };
  }

  async initiateTransfer(
    input: InitiateTransferInput,
  ): Promise<InitiateTransferResult> {
    // Decode the recipientCode created above
    const [, accountNumber, bankCode] = input.recipientCode.split('_');

    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/transfers`,
          {
            account_bank: bankCode,
            account_number: accountNumber,
            amount: new Decimal(input.amount).toNumber(),
            currency: input.currency,
            reference: input.reference,
            narration: input.reason ?? 'HomeBridge transfer',
          },
          { headers: this.headers, timeout: 15_000 },
        ),
      );

      const data = response.data;

      if (data?.status !== 'success' || !data?.data) {
        throw new BadGatewayException(
          data?.message ?? 'Unable to initiate transfer',
        );
      }

      return {
        providerReference: data.data.reference ?? String(data.data.id),
        status: this.mapStatus(data.data.status),
        message: data.message,
      };
    } catch (error: any) {
      const message = error?.response?.data?.message ?? error?.message;
      this.logger.error(`Flutterwave transfer failed: ${message}`);
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException(
        message ?? 'Transfer service is currently unavailable',
      );
    }
  }

  private mapStatus(status: string): InitiateTransferResult['status'] {
    switch (status?.toLowerCase()) {
      case 'successful': return 'SUCCESS';
      case 'failed':     return 'FAILED';
      case 'processing': return 'PROCESSING';
      default:           return 'PENDING';
    }
  }
}
