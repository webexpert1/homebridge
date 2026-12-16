import { Injectable, Logger } from '@nestjs/common';
import {
  CreateRecipientInput,
  CreateRecipientResult,
  InitiateTransferInput,
  InitiateTransferResult,
  TransferProvider,
} from './transfer.provider';

@Injectable()
export class MockTransferProvider implements TransferProvider {
  private readonly logger = new Logger(MockTransferProvider.name);

  async createRecipient(
    input: CreateRecipientInput,
  ): Promise<CreateRecipientResult> {
    this.logger.warn(
      `[MOCK] createRecipient — ${input.name} ${input.accountNumber} (${input.bankCode})`,
    );

    return {
      recipientCode: `mock_RCP_${input.accountNumber}_${input.bankCode}`,
    };
  }

  async initiateTransfer(
    input: InitiateTransferInput,
  ): Promise<InitiateTransferResult> {
    this.logger.warn(
      `[MOCK] initiateTransfer — ${input.reference} ${input.currency} ${input.amount}`,
    );

    return {
      providerReference: `mock_TRF_${input.reference}`,
      status: 'PENDING',
      message: 'Mock transfer queued',
    };
  }
}
