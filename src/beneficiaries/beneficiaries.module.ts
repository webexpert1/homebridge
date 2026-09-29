import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { BeneficiariesController } from './beneficiaries.controller';
import { BeneficiariesService } from './beneficiaries.service';
import { BENEFICIARY_VERIFICATION_PROVIDER } from './providers/beneficiary-verification.provider';
import { PrismaService } from 'src/database/prisma.service';
import { PaystackBeneficiaryVerificationProvider } from './providers/paystack-beneficiary-verification.provider';
import { BanksService } from 'src/banks/banks.service';

@Module({
  imports: [HttpModule],
  controllers: [BeneficiariesController],
  providers: [
    BeneficiariesService,
    BanksService,
    {
      provide: BENEFICIARY_VERIFICATION_PROVIDER,
      useClass: PaystackBeneficiaryVerificationProvider
    },
    PrismaService
  ],
  exports: [BeneficiariesService]
})
export class BeneficiariesModule {}
