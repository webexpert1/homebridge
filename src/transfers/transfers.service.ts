import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  import { randomUUID } from 'crypto';

  
  import { CreateTransferDto } from './dto/create-transfer.dto';
  import {
    TRANSFER_PROVIDER,
    TransferProvider,
  } from './providers/transfer.provider';
  import { Inject } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma.service';
import { TransactionStatus, TransferStatus } from '@prisma/client';
  
  @Injectable()
  export class TransfersService {
    constructor(
      private readonly prisma: PrismaService,
  
      @Inject(TRANSFER_PROVIDER)
      private readonly transferProvider: TransferProvider,
    ) {}
  
    async create(userId: string, dto: CreateTransferDto) {
      /*
       * Step 1:
       * Load the quote and beneficiary.
       */
      const quote = await this.prisma.quote.findFirst({
        where: {
          id: dto.quoteId,
          userId,
        },
      });
  
      if (!quote) {
        throw new NotFoundException('Quote not found');
      }
  
      const beneficiary = await this.prisma.beneficiary.findFirst({
        where: {
          id: dto.beneficiaryId,
          userId,
        },
      });
  
      if (!beneficiary) {
        throw new NotFoundException('Beneficiary not found');
      }
  
      /*
       * Step 2:
       * Quote validation.
       */
      if (quote.status !== 'ACTIVE') {
        throw new ConflictException(
          `Quote is ${quote.status.toLowerCase()}`,
        );
      }
  
      if (quote.expiresAt <= new Date()) {
        await this.prisma.quote.update({
          where: {
            id: quote.id,
          },
          data: {
            status: 'EXPIRED',
          },
        });
  
        throw new ConflictException('Quote has expired');
      }
  
      /*
       * Step 3:
       * Beneficiary must be verified.
       */
      if (beneficiary.status !== 'VERIFIED') {
        throw new ConflictException(
          'Beneficiary must be verified before creating a transfer',
        );
      }
  
      /*
       * Step 4:
       * Ensure provider recipient exists.
       */
    
  
      /*
       * Step 5:
       * Create internal transaction + transfer.
       *
       * The quote is consumed atomically.
       */
      const transactionReference =
        `trx-${randomUUID()}`;
  
      const transferReference =
        `trf-${randomUUID()}`;
  
      const result = await this.prisma.$transaction(
        async (tx) => {
          const consumedQuote =
            await tx.quote.updateMany({
              where: {
                id: quote.id,
                userId,
                status: 'ACTIVE',
                expiresAt: {
                  gt: new Date(),
                },
              },
              data: {
                status: 'USED',
                usedAt: new Date(),
              },
            });
  
          if (consumedQuote.count !== 1) {
            throw new ConflictException(
              'Quote is no longer available',
            );
          }
  
          const transaction =
            await tx.transaction.create({
              data: {
                userId,
                beneficiaryId: beneficiary.id,
                reference: transactionReference,
                type: 'TRANSFER',
                status: 'PAYMENT_PENDING',
  
                sourceCurrency:
                  quote.sourceCurrency,
  
                sourceAmount:
                  quote.totalAmount,
  
                destinationCurrency:
                  quote.destinationCurrency,
  
                destinationAmount:
                  quote.destinationAmount,
  
                exchangeRate:
                  quote.exchangeRate,
  
                feeAmount:
                  quote.feeAmount,
  
                feeCurrency:
                  quote.feeCurrency,
              },
            });
  
          const transfer =
            await tx.transfer.create({
              data: {
                transactionId: transaction.id,
                beneficiaryId: beneficiary.id,
  
                reference: transferReference,
                provider: 'PAYSTACK',
  
                amount:
                  quote.destinationAmount,
  
                currency:
                  quote.destinationCurrency,
  
                status: 'PENDING',
  
                // providerRecipientCode:
                //   recipientCode,
              },
            });
  
          return {
            transaction,
            transfer,
            transferReference,
          };
        },
      );
  
      /*
       * Step 6:
       * Initiate external payout AFTER the DB transaction.
       */
      // try {
      //   const providerResult =
      //     await this.transferProvider.initiateTransfer({
      //       amount: quote.destinationAmount.toString(),
      //       currency: quote.destinationCurrency,
      //       recipientCode,
      //       reference: transferReference,
      //     });
  
      //     // TODO
      //     //  reference: transfer.reference, above,
      //   const updatedTransfer =
      //     await this.prisma.transfer.update({
      //       where: {
      //         id: result.transfer.id,
      //       },
      //       data: {
      //         providerReference:
      //           providerResult.providerReference,
  
      //         status:
      //           this.mapProviderStatus(
      //             providerResult.status,
      //           ),
  
      //         initiatedAt: new Date(),
      //       },
      //     });
  
      //   await this.prisma.transaction.update({
      //     where: {
      //       id: result.transaction.id,
      //     },
      //     data: {
      //       status:
      //         this.mapTransactionStatus(
      //           providerResult.status,
      //         ),
      //     },
      //   });
  
      //   return {
      //     transaction: result.transaction,
      //     transfer: updatedTransfer,
      //   };
      return {
        transactionId: result.transaction.id,
        transactionReference: result.transaction.reference,
        transferReference: result.transferReference,
        status: result.transaction.status,
        sourceAmount: result.transaction.sourceAmount,
        sourceCurrency: result.transaction.sourceCurrency,
        destinationAmount: result.transaction.destinationAmount,
        destinationCurrency: result.transaction.destinationCurrency,
        feeAmount: result.transaction.feeAmount,
      };
    }
  
    async findAll(userId: string) {
      return this.prisma.transfer.findMany({
        where: {
          transaction: {
            userId,
          },
        },
        include: {
          beneficiary: true,
          transaction: true,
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
      const transfer =
        await this.prisma.transfer.findFirst({
          where: {
            id,
            transaction: {
              userId,
            },
          },
          include: {
            beneficiary: true,
            transaction: true,
          },
        });
  
      if (!transfer) {
        throw new NotFoundException(
          'Transfer not found',
        );
      }
  
      return transfer;
    }
  
    private mapProviderStatus(
      status: string,
    ) {
      switch (status) {
        case 'SUCCESS':
          return 'SUCCESS' as const;
  
        case 'FAILED':
          return 'FAILED' as const;
  
        case 'PROCESSING':
          return 'PROCESSING' as const;
  
        default:
          return 'PENDING' as const;
      }
    }
  
    private mapTransactionStatus(
      status: string,
    ) {
      switch (status) {
        case 'SUCCESS':
          return 'COMPLETED' as const;
  
        case 'FAILED':
          return 'FAILED' as const;
  
        case 'PROCESSING':
          return 'TRANSFER_PROCESSING' as const;
  
        default:
          return 'TRANSFER_PENDING' as const;
      }
    }


    private mapProviderTransferStatus(
      status:
        | 'PENDING'
        | 'PROCESSING'
        | 'SUCCESS'
        | 'FAILED'
        | 'REVERSED',
    ): TransferStatus {
      switch (status) {
        case 'PENDING':
          return 'PENDING';
    
        case 'PROCESSING':
          return 'PROCESSING';
    
        case 'SUCCESS':
          return 'SUCCESS';
    
        case 'FAILED':
          return 'FAILED';
    
        case 'REVERSED':
          return 'REVERSED';
    
        default:
          return 'PENDING';
      }
    }

    private mapTransferToTransactionStatus(
      status:
        | 'PENDING'
        | 'PROCESSING'
        | 'SUCCESS'
        | 'FAILED'
        | 'REVERSED',
    ): TransactionStatus {
      switch (status) {
        case 'PENDING':
          return 'TRANSFER_PENDING';
    
        case 'PROCESSING':
          return 'TRANSFER_PROCESSING';
    
        case 'SUCCESS':
          return 'COMPLETED';
    
        case 'FAILED':
          return 'FAILED';
    
        case 'REVERSED':
          return 'REVERSED';
    
        default:
          return 'TRANSFER_PENDING';
      }
    }
   
    async initiatePayoutForTransaction1(
      transactionId: string,
    ) {
      const transaction =
        await this.prisma.transaction.findUnique({
          where: {
            id: transactionId,
          },
          include: {
            transfer: true,
          },
        });
    
      if (!transaction) {
        throw new NotFoundException(
          'Transaction not found',
        );
      }
    
      if (!transaction.transfer) {
        throw new NotFoundException(
          'Transfer not found',
        );
      }
    
      const transfer = transaction.transfer;
    
      /**
       * Idempotency protection.
       *
       * If payout has already started, do nothing.
       */
      if (
        transfer.status !== 'PENDING'
      ) {
        return transfer;
      }
    
      if (
        transaction.status !==
        'TRANSFER_PENDING'
      ) {
        return transfer;
      }
    
      if (
        !transfer.providerRecipientCode
      ) {
        throw new BadRequestException(
          'Transfer recipient has not been configured',
        );
      }
    
      try {
        const result =
          await this.transferProvider
            .initiateTransfer({
              amount: transfer.amount.toString(),
              currency: transfer.currency,
              recipientCode:
                transfer.providerRecipientCode,
              reference:
                transfer.reference,
              reason:
                `HomeBridge transfer ${transaction.reference}`,
            });
    
        const mappedStatus =
          this.mapProviderTransferStatus(
            result.status,
          );
    
        const updatedTransfer =
          await this.prisma.transfer.update({
            where: {
              id: transfer.id,
            },
            data: {
              providerReference:
                result.providerReference,
              status: mappedStatus,
              initiatedAt:
                transfer.initiatedAt ??
                new Date(),
            },
          });
    
        await this.prisma.transaction.update({
          where: {
            id: transaction.id,
          },
          data: {
            status:
              this.mapTransferToTransactionStatus(
                result.status,
              ),
          },
        });
    
        return updatedTransfer;
      } catch (error) {
        /**
         * IMPORTANT:
         *
         * Do not mark the transfer FAILED simply because
         * our request to Paystack failed.
         *
         * The request may have reached Paystack even if
         * our HTTP request timed out.
         *
         * Leave it PENDING so reconciliation/retry can
         * verify the reference before retrying.
         */
        await this.prisma.transfer.update({
          where: {
            id: transfer.id,
          },
          data: {
            failureReason:
              error instanceof Error
                ? error.message
                : 'Unable to initiate transfer',
          },
        });
    
        throw error;
      }
    }
    async initiatePayoutForTransaction(transactionId: string) {
      const transaction =
        await this.prisma.transaction.findUnique({
          where: {
            id: transactionId,
          },
          include: {
            transfer: true,
            beneficiary: true,
          },
        });
    
      if (!transaction) {
        throw new NotFoundException(
          'Transaction not found',
        );
      }
    
      if (!transaction.transfer) {
        throw new NotFoundException(
          'Transfer not found',
        );
      }
    
      if (transaction.status !== 'TRANSFER_PENDING') {
        throw new ConflictException(
          `Transaction cannot be paid from status ${transaction.status}`,
        );
      }
    
      if (transaction.transfer.status !== 'PENDING') {
        throw new ConflictException(
          `Transfer cannot be initiated from status ${transaction.transfer.status}`,
        );
      }
    
      const beneficiary = transaction.beneficiary;
    
      if (!beneficiary) {
        throw new NotFoundException(
          'Beneficiary not found',
        );
      }
    
      // Create Paystack recipient only now
      let recipientCode =
        beneficiary.providerRecipientCode;
    
      if (!recipientCode) {
        const recipient =
          await this.transferProvider.createRecipient({
            name: beneficiary.name,
            accountNumber: beneficiary.accountNumber,
            bankCode: beneficiary.bankCode,
            currency: transaction.destinationCurrency,
          });
    
        recipientCode = recipient.recipientCode;
    
        await this.prisma.beneficiary.update({
          where: {
            id: beneficiary.id,
          },
          data: {
            providerRecipientCode: recipientCode,
          },
        });
      }
    
      // Now initiate the actual payout
      const providerResult =
        await this.transferProvider.initiateTransfer({
          amount: transaction.destinationAmount.toString(),
          currency: transaction.destinationCurrency,
          recipientCode,
          reference: transaction.transfer.reference,
        });
    
      return providerResult;
    }
  }
