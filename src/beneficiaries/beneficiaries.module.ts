import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { BeneficiariesController } from './beneficiaries.controller';
import { BeneficiariesService } from './beneficiaries.service';
import { BENEFICIARY_VERIFICATION_PROVIDER } from './providers/beneficiary-verification.provider';
import { PrismaService } from 'src/database/prisma.service';
import { PaystackBeneficiaryVerificationProvider } from './providers/paystack-beneficiary-verification.provider';
import { FlutterwaveBeneficiaryVerificationProvider } from './providers/flutterwave-beneficiary-verification.provider';
import { MockBeneficiaryVerificationProvider } from './providers/mock-beneficiary-verification.provider';
import { BanksModule } from 'src/banks/banks.module';

@Module({
  imports: [HttpModule, BanksModule],
  controllers: [BeneficiariesController],
  providers: [
    BeneficiariesService,
    PrismaService,
    PaystackBeneficiaryVerificationProvider,
    FlutterwaveBeneficiaryVerificationProvider,
    MockBeneficiaryVerificationProvider,
    {
      provide: BENEFICIARY_VERIFICATION_PROVIDER,
      useFactory: (
        config: ConfigService,
        paystack: PaystackBeneficiaryVerificationProvider,
        flutterwave: FlutterwaveBeneficiaryVerificationProvider,
        mock: MockBeneficiaryVerificationProvider,
      ) => {
        switch (config.get('BENEFICIARY_VERIFICATION_PROVIDER_NAME')) {
          case 'flutterwave': return flutterwave;
          case 'mock':        return mock;
          default:            return paystack;
        }
      },
      inject: [ConfigService, PaystackBeneficiaryVerificationProvider, FlutterwaveBeneficiaryVerificationProvider, MockBeneficiaryVerificationProvider],
    },
  ],
  exports: [BeneficiariesService],
})
export class BeneficiariesModule {}
