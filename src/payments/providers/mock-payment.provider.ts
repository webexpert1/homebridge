import { Injectable, Logger } from '@nestjs/common';
import {
  InitializePaymentInput,
  InitializePaymentResult,
  PaymentProvider,
  VerifyPaymentResult,
  VerifyTransferResult,
} from './payment.provider';

@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  private readonly logger = new Logger(MockPaymentProvider.name);

  async initializePayment(
    input: InitializePaymentInput,
  ): Promise<InitializePaymentResult> {
    this.logger.warn(
      `[MOCK] initializePayment — ${input.reference} ${input.currency} ${input.amount}`,
    );

    return {
      authorizationUrl: `http://localhost:3000/mock-pay?ref=${input.reference}`,
      accessCode: `mock_access_${input.reference}`,
      providerReference: `mock_${input.reference}`,
    };
  }

  async verifyPayment(reference: string, _flwTransactionId?: string): Promise<VerifyPaymentResult> {
    this.logger.warn(`[MOCK] verifyPayment — ${reference}`);

    return {
      status: 'success',
      reference,
      amount: '0',   // overridden by processSuccessfulPayment from DB
      currency: '',  // overridden by processSuccessfulPayment from DB
      paidAt: new Date(),
      gatewayResponse: 'Mock payment successful',
    };
  }

  async verifyTransfer(reference: string): Promise<VerifyTransferResult> {
    this.logger.warn(`[MOCK] verifyTransfer — ${reference}`);

    return {
      reference,
      status: 'success',
      amount: '0',
      currency: '',
    };
  }
}
