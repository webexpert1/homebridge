import {
  BadGatewayException,
  Injectable,
  Logger,
} from '@nestjs/common';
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
export class PaystackPaymentProvider implements PaymentProvider {
  private readonly logger = new Logger(
    PaystackPaymentProvider.name,
  );

  private readonly baseUrl =
    process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co';

  constructor(
    private readonly httpService: HttpService,
  ) {}

  private get headers() {
    return {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      'Content-Type': 'application/json',
    };
  }

  async initializePayment(
    input: InitializePaymentInput,
  ): Promise<InitializePaymentResult> {
    try {
      const amountInSubunit = new Decimal(input.amount)
        .mul(100)
        .toFixed(0);

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/transaction/initialize`,
          {
            email: input.email,
            amount: amountInSubunit,
            currency: input.currency,
            reference: input.reference,
            callback_url: input.callbackUrl,
            metadata: input.metadata,
          },
          {
            headers: this.headers,
            timeout: 15_000,
          },
        ),
      );

      const data = response.data;

      if (!data?.status || !data?.data) {
        throw new BadGatewayException(
          data?.message || 'Unable to initialize payment',
        );
      }

      return {
        authorizationUrl: data.data.authorization_url,
        accessCode: data.data.access_code,
        providerReference: data.data.reference,
      };
    } catch (error: any) {
      this.logger.error(
        `Paystack payment initialization failed: ${
          error?.response?.data?.message ?? error?.message
        }`,
      );

      if (error instanceof BadGatewayException) {
        throw error;
      }

      throw new BadGatewayException(
        error?.response?.data?.message ?? 'Payment provider is currently unavailable',
      );
    }
  }

  async verifyPayment(
    reference: string,
    _flwTransactionId?: string,
  ): Promise<VerifyPaymentResult> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(
          `${this.baseUrl}/transaction/verify/${encodeURIComponent(reference)}`,
          {
            headers: this.headers,
            timeout: 15_000,
          },
        ),
      );

      const data = response.data?.data;

      if (!data) {
        throw new BadGatewayException(
          'Invalid payment verification response',
        );
      }

      return {
        status: data.status,
        reference: data.reference,
        amount: new Decimal(data.amount)
          .div(100)
          .toFixed(2),
        currency: data.currency,
        paidAt: data.paid_at
          ? new Date(data.paid_at)
          : undefined,
        gatewayResponse: data.gateway_response,
      };
    } catch (error: any) {
      this.logger.error(
        `Paystack payment verification failed: ${
          error?.response?.data?.message ?? error?.message
        }`,
      );

      if (error instanceof BadGatewayException) {
        throw error;
      }

      throw new BadGatewayException(
        'Unable to verify payment',
      );
    }
  }

  async verifyTransfer(
    reference: string,
  ): Promise<VerifyTransferResult> {
    const response = await firstValueFrom(
      this.httpService.get(
        `${this.baseUrl}/transfer/verify/${encodeURIComponent(reference)}`,
        {
          headers: this.headers,
          timeout: 15_000,
        },
      ),
    );
  
    const data = response.data?.data;
  
    if (!response.data?.status || !data) {
      throw new BadGatewayException(
        'Unable to verify transfer with provider',
      );
    }
  
    return {
      reference: data.reference,
      status: data.status,
      amount: new Decimal(data.amount).div(100).toFixed(2),
      currency: data.currency,
    };
  }
}