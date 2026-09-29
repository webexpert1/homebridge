export interface VerifyBeneficiaryInput {
    accountNumber: string;
    bankCode: string;
  }
  
  export interface VerifyBeneficiaryResult {
    verified: boolean;
    accountName?: string;
    accountNumber?: string;
    bankCode?: string;
    message?: string;
  }