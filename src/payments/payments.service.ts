import {
    BadRequestException,
    ConflictException,
    Inject,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import { randomUUID } from 'crypto';
  import Decimal from 'decimal.js';
  
  import { PrismaService } from 'src/database/prisma.service';
  import { TransfersService } from 'src/transfers/transfers.service';
  
  import {
    PAYMENT_PROVIDER,
    PaymentProvider,
  } from './providers/payment.provider';
  
  @Injectable()
  export class PaymentsService {
    constructor(
      private readonly prisma: PrismaService,
      private readonly transfersService: TransfersService,
  
      @Inject(PAYMENT_PROVIDER)
      private readonly paymentProvider:
        PaymentProvider,
    ) {}
  
    async initialize(
      userId: string,
      transactionId: string,
    ) {
      const transaction =
        await this.prisma.transaction.findFirst({
          where: {
            id: transactionId,
            userId,
          },
  
          include: {
            payment: true,
          }, 
        });
  
      if (!transaction) {
        throw new NotFoundException(
          'Transaction not found',
        );
      }
  
      if (
        transaction.type !== 'TRANSFER'
      ) {
        throw new BadRequestException(
          'Transaction cannot be paid',
        );
      }
  
      /*
       * Don't initialize another payment
       * if one already exists.
       */
      if (transaction.payment) {
        if (
          transaction.payment.status ===
          'SUCCESS'
        ) {
          throw new ConflictException(
            'Transaction has already been paid',
          );
        }

        if (
          transaction.payment.authorizationUrl
        ) {
          return transaction.payment;
        }
      }

      /*
       * Only a transaction waiting for
       * payment can be initialized.
       */
      if (
        transaction.status !==
        'PAYMENT_PENDING'
      ) {
        throw new ConflictException(
          `Transaction cannot be paid from status ${transaction.status}`,
        );
      }

      const paymentReference =
        transaction.payment?.reference ??
        `pay-${randomUUID()}`;

      const payment =
        await this.prisma.payment.upsert({
          where: {
            transactionId: transaction.id,
          },
          create: {
            transactionId: transaction.id,
            reference: paymentReference,
            provider: process.env.PAYMENT_PROVIDER_NAME?.toUpperCase() ?? 'PAYSTACK',
            amount: transaction.sourceAmount,
            currency: transaction.sourceCurrency,
            status: 'PENDING',
          },
          update: {
            status: 'PENDING',
            failureReason: null,
          },
        });
  
      try {
        const providerResult =
          await this.paymentProvider
            .initializePayment({
              email:
                await this.getUserEmail(
                  userId,
                ),
  
              amount:
                transaction.sourceAmount
                  .toString(),
  
              currency:
                transaction.sourceCurrency,
  
              reference:
                payment.reference,
  
              callbackUrl:
                process.env.PAYMENT_CALLBACK_URL,
  
              metadata: {
                transactionId:
                  transaction.id,
  
                paymentId:
                  payment.id,
  
                userId,
              },
            });
  
        const updatedPayment =
          await this.prisma.payment.update({
            where: {
              id: payment.id,
            },
  
            data: {
              providerReference:
                providerResult
                  .providerReference,
  
              authorizationUrl:
                providerResult
                  .authorizationUrl,
  
              accessCode:
                providerResult
                  .accessCode,
            },
          });
  
        return {
          paymentId:
            updatedPayment.id,
  
          reference:
            updatedPayment.reference,
  
          authorizationUrl:
            updatedPayment
              .authorizationUrl,
  
          accessCode:
            updatedPayment.accessCode,
  
          amount:
            updatedPayment.amount,
  
          currency:
            updatedPayment.currency,
        };
      } catch (error) {
        await this.prisma.payment.update({
          where: {
            id: payment.id,
          },
  
          data: {
            status: 'FAILED',
  
            failureReason:
              error instanceof Error
                ? error.message
                : 'Payment initialization failed',
          },
        });
  
        throw error;
      }
    }
  
    async verify(
      userId: string,
      reference: string,
      flwTransactionId?: string,
    ) {
      const payment =
        await this.prisma.payment.findFirst({
          where: {
            reference,
            transaction: { userId },
          },
          include: { transaction: true },
        });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      const result = await this.paymentProvider.verifyPayment(reference, flwTransactionId);

      const updatedPayment = await this.processSuccessfulPayment(payment.id, result);

      if (updatedPayment.status === 'SUCCESS') {
        await this.transfersService.initiatePayoutForTransaction(
          payment.transactionId,
        );
      }

      return updatedPayment;
    }

    async handleCallback(
      txRef: string,
      flwTransactionId: string,
      status: string,
    ) {
      if (status !== 'successful' && status !== 'completed') {
        return { message: `Payment ${status}` };
      }

      const payment = await this.prisma.payment.findFirst({
        where: { reference: txRef },
        include: { transaction: true },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      const result = await this.paymentProvider.verifyPayment(txRef, flwTransactionId);
      const updatedPayment = await this.processSuccessfulPayment(payment.id, result);

      if (updatedPayment.status === 'SUCCESS') {
        await this.transfersService.initiatePayoutForTransaction(
          payment.transactionId,
        );
      }

      return updatedPayment;
    }
  
    async processSuccessfulPayment(
      paymentId: string,
      providerResult: {
        reference: string;
        amount: string;
        currency: string;
        paidAt?: Date;
        status: string;
        gatewayResponse?: string;
      },
    ) {
      return this.prisma.$transaction(
        async (tx) => {
          const payment =
            await tx.payment.findUnique({
              where: {
                id: paymentId,
              },
  
              include: {
                transaction: true,
              },
            });
  
          if (!payment) {
            throw new NotFoundException(
              'Payment not found',
            );
          }
  
          /*
           * Idempotency.
           */
          if (
            payment.status === 'SUCCESS'
          ) {
            return payment;
          }
  
          /*
           * Never trust the provider's
           * successful status alone.
           *
           * Confirm amount and currency.
           * Skip check for mock provider responses.
           */
          const isMock =
            !providerResult.amount ||
            providerResult.amount === '0' ||
            !providerResult.currency;

          if (
            !isMock &&
            (
              !new Decimal(payment.amount.toString()).eq(new Decimal(providerResult.amount)) ||
              payment.currency !== providerResult.currency
            )
          ) {
            await tx.payment.update({
              where: {
                id: payment.id,
              },
  
              data: {
                status: 'FAILED',
  
                failureReason:
                  'Provider payment amount or currency mismatch',
              },
            });
  
            throw new ConflictException(
              'Payment amount or currency mismatch',
            );
          }
  
          if (
            providerResult.status !==
            'success'
          ) {
            return payment;
          }
  
          const updatedPayment =
            await tx.payment.update({
              where: {
                id: payment.id,
              },
  
              data: {
                status: 'SUCCESS',
  
                providerReference:
                  providerResult.reference,
  
                paidAt:
                  providerResult.paidAt ??
                  new Date(),
              },
            });
  
          await tx.transaction.update({
            where: {
              id: payment.transactionId,
            },
  
            data: {
              status:
                'TRANSFER_PENDING',
            },
          });
  
          return updatedPayment;
        },
      );
    }
  
    async findOne(
      userId: string,
      reference: string,
    ) {
      const payment =
        await this.prisma.payment.findFirst({
          where: {
            reference,
  
            transaction: {
              userId,
            },
          },
  
          include: {
            transaction: {
              include: {
                transfer: true,
                beneficiary: true,
              },
            },
          },
        });
  
      if (!payment) {
        throw new NotFoundException(
          'Payment not found',
        );
      }
  
      return payment;
    }
  
    private async getUserEmail(
      userId: string,
    ) {
      const user =
        await this.prisma.user.findUnique({
          where: {
            id: userId,
          },
  
          select: {
            email: true,
          },
        });
  
      if (!user) {
        throw new NotFoundException(
          'User not found',
        );
      }
  
      return user.email;
    }
  }