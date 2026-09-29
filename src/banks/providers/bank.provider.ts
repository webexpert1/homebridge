import { Bank } from "../types/bank.types";

export interface BankProvider {
    getBanks(): Promise<Bank[]>;
  }
  
  export const BANK_PROVIDER = 'BANK_PROVIDER';