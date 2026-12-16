export interface InitializePaymentInput {
    email: string;
    amount: string;
    currency: string;
    reference: string;
    callbackUrl?: string;
    metadata?: Record<string, unknown>;
  }
  
  export interface InitializePaymentResult {
    authorizationUrl: string;
    accessCode: string;
    providerReference: string;
  }
  
  export interface VerifyPaymentResult {
    status: string;
    reference: string;
    amount: string;
    currency: string;
    paidAt?: Date;
    gatewayResponse?: string;
  }

  export interface VerifyTransferResult {
    reference: string;
    status: string;
    amount: string;
    currency: string;
  }
  
  export interface PaymentProvider {
    initializePayment(
      input: InitializePaymentInput,
    ): Promise<InitializePaymentResult>;
  
    verifyPayment(
      reference: string,
      flwTransactionId?: string,
    ): Promise<VerifyPaymentResult>;

    verifyTransfer(
      reference: string,
    ): Promise<VerifyTransferResult>;
  }
  
  export const PAYMENT_PROVIDER = 'PAYMENT_PROVIDER';