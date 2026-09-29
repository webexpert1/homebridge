export interface Bank {
    name: string;
    code: string;
    slug?: string;
    longcode?: string;
    active: boolean;
    country: string;
    currency: string;
    type?: string;
  }
  
  export interface BankProvider {
    getBanks(): Promise<Bank[]>;
  }
  
  export const BANK_PROVIDER = 'BANK_PROVIDER';