import { Injectable } from '@nestjs/common';

import {
  BeneficiaryVerificationProvider,
} from './beneficiary-verification.provider';

import {
  VerifyBeneficiaryInput,
  VerifyBeneficiaryResult,
} from '../types/beneficiary-verification.types';

@Injectable()
export class MockBeneficiaryVerificationProvider
  implements BeneficiaryVerificationProvider
{
  async verifyAccount(
    input: VerifyBeneficiaryInput,
  ): Promise<VerifyBeneficiaryResult> {
    return {
      verified: true,
      accountName: 'TEST BENEFICIARY',
      accountNumber: input.accountNumber,
      bankCode: input.bankCode,
      message: 'Account verified successfully',
    };
  }
}