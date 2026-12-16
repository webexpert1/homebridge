import {
    BadGatewayException,
    Injectable,
    Logger,
  } from '@nestjs/common';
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
  export class PaystackTransferProvider implements TransferProvider {
    private readonly logger = new Logger(
      PaystackTransferProvider.name,
    );
  
    private readonly baseUrl =
      process.env.PAYSTACK_BASE_URL ?? 'https://api.paystack.co';
  
    constructor(private readonly httpService: HttpService) {}
  
    private get headers() {
      return {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      };
    }
  
    async createRecipient(
      input: CreateRecipientInput,
    ): Promise<CreateRecipientResult> {
      try {
        const response = await firstValueFrom(
          this.httpService.post(
            `${this.baseUrl}/transferrecipient`,
            {
              type: 'nuban',
              name: input.name,
              account_number: input.accountNumber,
              bank_code: input.bankCode,
              currency: input.currency,
            },
            {
              headers: this.headers,
            },
          ),
        );
  
        const data = response.data;
  
        if (!data?.status || !data?.data?.recipient_code) {
          throw new BadGatewayException(
            data?.message ?? 'Unable to create transfer recipient',
          );
        }
  
        return {
          recipientCode: data.data.recipient_code,
        };
      } catch (error: any) {
        const message = error?.response?.data?.message ?? error?.message;
        this.logger.error(`Paystack recipient creation failed: ${message}`);

        if (error instanceof BadGatewayException) throw error;

        throw new BadGatewayException(
          message ?? 'Transfer recipient service is currently unavailable',
        );
      }
    }
  
    async initiateTransfer(
      input: InitiateTransferInput,
    ): Promise<InitiateTransferResult> {
      try {
        const amountInKobo = new Decimal(input.amount)
          .mul(100)
          .toDecimalPlaces(0)
          .toNumber();
  
        const response = await firstValueFrom(
          this.httpService.post(
            `${this.baseUrl}/transfer`,
            {
              source: 'balance',
              amount: amountInKobo,
              recipient: input.recipientCode,
              reference: input.reference,
              reason: input.reason,
              currency: input.currency,
            },
            {
              headers: this.headers,
            },
          ),
        );
  
        const data = response.data;
  
        if (!data?.status || !data?.data) {
          throw new BadGatewayException(
            data?.message ?? 'Unable to initiate transfer',
          );
        }
  
        return {
          providerReference:
            data.data.reference ?? String(data.data.id),
          status: this.mapStatus(data.data.status),
          message: data.message,
        };
      } catch (error: any) {
        const message = error?.response?.data?.message ?? error?.message;
        this.logger.error(`Paystack transfer failed: ${message}`);

        if (error instanceof BadGatewayException) throw error;

        throw new BadGatewayException(
          message ?? 'Transfer service is currently unavailable',
        );
      }
    }
  
    private mapStatus(
      status: string,
    ): InitiateTransferResult['status'] {
      switch (status?.toLowerCase()) {
        case 'success':
          return 'SUCCESS';
  
        case 'failed':
          return 'FAILED';
  
        case 'processing':
          return 'PROCESSING';
  
        default:
          return 'PENDING';
      }
    }
  }