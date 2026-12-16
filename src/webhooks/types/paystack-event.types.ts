export enum PaystackEventType {
    CHARGE_SUCCESS = 'charge.success',
  
    TRANSFER_SUCCESS = 'transfer.success',
    TRANSFER_FAILED = 'transfer.failed',
    TRANSFER_REVERSED = 'transfer.reversed',
  }
  
  export interface PaystackWebhookPayload {
    event: string;
  
    data: {
      id?: number;
  
      reference?: string;
  
      amount?: number;
  
      currency?: string;
  
      status?: string;
  
      recipient?: {
        recipient_code?: string;
        name?: string;
        details?: {
          account_number?: string;
          bank_code?: string;
        };
      };
  
      transfer_code?: string;
  
      reason?: string;

      paid_at?: string;

      gateway_response?: string;
  
      customer?: {
        email?: string;
      };
  
      [key: string]: unknown;
    };
  }