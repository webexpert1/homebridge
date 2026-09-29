import { VerifyBeneficiaryInput, VerifyBeneficiaryResult } from "../types/beneficiary-verification.types";


export interface BeneficiaryVerificationProvider {
    verifyAccount(input: VerifyBeneficiaryInput): Promise<VerifyBeneficiaryResult>;
}

export const BENEFICIARY_VERIFICATION_PROVIDER =
  'BENEFICIARY_VERIFICATION_PROVIDER';