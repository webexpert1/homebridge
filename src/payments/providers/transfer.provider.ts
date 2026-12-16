export interface CreateRecipientInput {
    name: string;
    accountNumber: string;
    bankCode: string;
    currency: string;
  }
  
  export interface CreateRecipientResult {
    recipientCode: string;
  }
  
  export interface InitiateTransferInput {
    amount: string;
    currency: string;
    recipientCode: string;
    reference: string;
    reason?: string;
  }
  
  export interface InitiateTransferResult {
    providerReference: string;
    status:
      | 'PENDING'
      | 'PROCESSING'
      | 'SUCCESS'
      | 'FAILED'
      | 'REVERSED';
    message?: string;
  }
  
  export interface TransferProvider {
    createRecipient(
      input: CreateRecipientInput,
    ): Promise<CreateRecipientResult>;
  
    initiateTransfer(
      input: InitiateTransferInput,
    ): Promise<InitiateTransferResult>;
  }
  
  export const TRANSFER_PROVIDER =
    'TRANSFER_PROVIDER';