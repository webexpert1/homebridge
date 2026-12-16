import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import Decimal from 'decimal.js';

import {
  InitializePaymentInput,
  InitializePaymentResult,
  PaymentProvider,
  VerifyPaymentResult,
  VerifyTransferResult,
} from './payment.provider';

@Injectable()
export class FlutterwavePaymentProvider implements PaymentProvider {
  private readonly logger = new Logger(FlutterwavePaymentProvider.name);
  private readonly baseUrl = 'https://api.flutterwave.com/v3';

  constructor(private readonly httpService: HttpService) {}

  private get headers() {
    return {
      Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
      'Content-Type': 'application/json',
    };
  }

  async initializePayment(
    input: InitializePaymentInput,
  ): Promise<InitializePaymentResult> {
    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/payments`,
          {
            tx_ref: input.reference,
            amount: input.amount,
            currency: input.currency,
            redirect_url: input.callbackUrl,
            customer: { email: input.email },
            meta: input.metadata,
          },
          { headers: this.headers, timeout: 15_000 },
        ),
      );

      const data = response.data;

      if (data?.status !== 'success' || !data?.data?.link) {
        throw new BadGatewayException(
          data?.message ?? 'Unable to initialize payment',
        );
      }

      return {
        authorizationUrl: data.data.link,
        accessCode: input.reference,
        providerReference: input.reference,
      };
    } catch (error: any) {
      this.logger.error(
        `Flutterwave payment initialization failed: ${error?.response?.data?.message ?? error?.message}`,
      );
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException(
        error?.response?.data?.message ?? 'Payment provider is currently unavailable',
      );
    }
  }

  async verifyPayment(reference: string, flwTransactionId?: string): Promise<VerifyPaymentResult> {
    try {
      // Use numeric transaction ID endpoint (no IP whitelist required)
      // Fall back to tx_ref endpoint if no ID provided
      const url = flwTransactionId
        ? `${this.baseUrl}/transactions/${flwTransactionId}/verify`
        : `${this.baseUrl}/transactions/verify_by_reference`;

      const params = flwTransactionId ? {} : { tx_ref: reference };

      const response = await firstValueFrom(
        this.httpService.get(url, {
          params,
          headers: this.headers,
          timeout: 15_000,
        }),
      );

      const data = response.data?.data;

      if (!data) {
        throw new BadGatewayException('Invalid payment verification response');
      }

      return {
        status: data.status === 'successful' ? 'success' : data.status,
        reference: data.tx_ref ?? reference,
        amount: new Decimal(data.amount).toFixed(2),
        currency: data.currency,
        paidAt: data.created_at ? new Date(data.created_at) : undefined,
        gatewayResponse: data.processor_response,
      };
    } catch (error: any) {
      this.logger.error(
        `Flutterwave payment verification failed: ${error?.response?.data?.message ?? error?.message}`,
      );
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException('Unable to verify payment');
    }
  }

  async verifyTransfer(reference: string): Promise<VerifyTransferResult> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(
          `${this.baseUrl}/transfers`,
          {
            params: { reference },
            headers: this.headers,
            timeout: 15_000,
          },
        ),
      );

      const data = response.data?.data?.[0];

      if (!data) {
        throw new BadGatewayException('Transfer not found');
      }

      return {
        reference: data.reference ?? reference,
        status: this.mapTransferStatus(data.status),
        amount: new Decimal(data.amount).toFixed(2),
        currency: data.currency,
      };
    } catch (error: any) {
      this.logger.error(
        `Flutterwave transfer verification failed: ${error?.response?.data?.message ?? error?.message}`,
      );
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException('Unable to verify transfer');
    }
  }

  private mapTransferStatus(status: string): string {
    switch (status?.toLowerCase()) {
      case 'successful': return 'success';
      case 'failed':     return 'failed';
      default:           return 'pending';
    }
  }
}
