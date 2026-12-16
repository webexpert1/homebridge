import {
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import { BeneficiaryStatus } from '@prisma/client';
  
  import { PrismaService } from '../database/prisma.service';
  
  import { CreateBeneficiaryDto } from './dto/create-beneficiary.dto';
  import { UpdateBeneficiaryDto } from './dto/update-beneficiary.dto';
  
  import {
    BENEFICIARY_VERIFICATION_PROVIDER,
    BeneficiaryVerificationProvider,
  } from './providers/beneficiary-verification.provider';
  
  import { Inject } from '@nestjs/common';
import { BanksService } from 'src/banks/banks.service';
  
  @Injectable()
  export class BeneficiariesService {
    constructor(
      private readonly prisma: PrismaService,
      private readonly banksService: BanksService,

      @Inject(BENEFICIARY_VERIFICATION_PROVIDER)
      private readonly verificationProvider:
        BeneficiaryVerificationProvider,
    ) {}

    async create(
      userId: string,
      dto: CreateBeneficiaryDto,
    ) {
      const bank = await this.banksService.findByCode(
        dto.bankCode,
      );

      if (!bank) {
        throw new NotFoundException(
          `Bank with code ${dto.bankCode} not found`,
        );
      }
    
      const existing =
        await this.prisma.beneficiary.findUnique({
          where: {
            userId_accountNumber_bankCode: {
              userId,
              accountNumber: dto.accountNumber,
              bankCode: dto.bankCode,
            },
          },
        });
    
      if (existing) {
        throw new ConflictException(
          'Beneficiary already exists',
        );
      }
    
      return this.prisma.beneficiary.create({
        data: {
          userId,
          name: dto.name,
          phone: dto.phone,
          email: dto.email,
          relationship: dto.relationship,
          state: dto.state,
          city: dto.city,
          accountNumber: dto.accountNumber,
          bankCode: bank.code,
          bankName: bank.name,
          status: 'UNVERIFIED',
        },
      });
    }
  
    async findAll(userId: string) {
      return this.prisma.beneficiary.findMany({
        where: {
          userId,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    }
  
    async findOne(
      userId: string,
      id: string,
    ) {
      const beneficiary =
        await this.prisma.beneficiary.findFirst({
          where: {
            id,
            userId,
          },
        });
  
      if (!beneficiary) {
        throw new NotFoundException(
          'Beneficiary not found',
        );
      }
  
      return beneficiary;
    }
  
    async update(
      userId: string,
      id: string,
      dto: UpdateBeneficiaryDto,
    ) {
      await this.findOne(userId, id);
  
      return this.prisma.beneficiary.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.phone !== undefined && { phone: dto.phone }),
          ...(dto.email !== undefined && { email: dto.email }),
          ...(dto.relationship !== undefined && { relationship: dto.relationship }),
          ...(dto.state !== undefined && { state: dto.state }),
          ...(dto.city !== undefined && { city: dto.city }),
        },
      });
    }
  
    async remove(
      userId: string,
      id: string,
    ) {
      await this.findOne(userId, id);
  
      await this.prisma.beneficiary.delete({
        where: {
          id,
        },
      });
  
      return {
        message: 'Beneficiary deleted successfully',
      };
    }
  
    async verify(
      userId: string,
      id: string,
    ) {
      const beneficiary =
        await this.findOne(userId, id);
  
      const result =
        await this.verificationProvider.verifyAccount({
          accountNumber:
            beneficiary.accountNumber ?? '',
  
          bankCode:
            beneficiary.bankCode ?? '',
        });
  
      if (!result.verified) {
        return this.prisma.beneficiary.update({
          where: {
            id: beneficiary.id,
          },
          data: {
            status: BeneficiaryStatus.VERIFICATION_FAILED,
            verificationMessage:
              result.message ??
              'Unable to verify beneficiary',
          },
        });
      }
  
      return this.prisma.beneficiary.update({
        where: {
          id: beneficiary.id,
        },
        data: {
          status: BeneficiaryStatus.VERIFIED,
          verifiedAt: new Date(),
          verificationMessage:
            result.message ??
            'Account verified successfully',
  
          // Provider's canonical account name
          // can eventually be stored here.
          name:
            result.accountName ??
            beneficiary.name ?? undefined,
        },
      });
    }
  }