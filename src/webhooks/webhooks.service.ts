import {
  BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
  } from '@nestjs/common';
  
  import { createHash } from 'crypto';

  
  import {
    PaystackEventType,
    PaystackWebhookPayload,
  } from './types/paystack-event.types';
  
  import { PaystackWebhookProvider } from './providers/paystack-webhook.provider';
import { PrismaService } from 'src/database/prisma.service';
import { PaymentsService } from 'src/payments/payments.service';
import { TransfersService } from 'src/transfers/transfers.service';
import { Prisma } from '@prisma/client';
  
  @Injectable()
  export class WebhooksService {
    private readonly logger =
      new Logger(WebhooksService.name);
  
    constructor(
      private readonly prisma: PrismaService,
      private readonly paymentsService: PaymentsService,
      private readonly transfersService: TransfersService,
      private readonly paystackWebhookProvider:
        PaystackWebhookProvider,
    ) {}
  
    async handlePaystackWebhook(
      rawBody: Buffer,
      signature: string,
      payload: PaystackWebhookPayload,
    ) {
      /*
       * 1. Verify Paystack signature.
       */
      this.paystackWebhookProvider.verifySignature(
        rawBody,
        signature,
      );
  
      /*
       * 2. Generate deterministic event fingerprint.
       */
      const eventFingerprint =
        this.generateFingerprint(rawBody);
  
      /*
       * 3. Ignore duplicate webhook.
       */
      const existing =
        await this.prisma.webhookEvent.findFirst({
          where: {
            provider: 'PAYSTACK',
            eventId: eventFingerprint,
          },
        });
  
      if (existing) {
        this.logger.log(
          `Duplicate Paystack webhook ignored: ${eventFingerprint}`,
        );
  
        return;
      }
  
      /*
       * 4. Persist webhook BEFORE processing.
       */
      const event =
        await this.prisma.webhookEvent.create({
          data: {
            provider: 'PAYSTACK',
  
            eventType:
              payload.event,
  
            eventId:
              eventFingerprint,
  
            reference:
              this.extractReference(payload),
  
            payload:
              payload as any,
          },
        });
  
      /*
       * 5. Process event.
       */
      try {
        await this.dispatchEvent(
          payload,
        );
  
        await this.prisma.webhookEvent.update({
          where: {
            id: event.id,
          },
          data: {
            processedAt: new Date(),
          },
        });
      } catch (error) {
        await this.prisma.webhookEvent.update({
          where: {
            id: event.id,
          },
          data: {
            failedAt: new Date(),
  
            failureReason:
              error instanceof Error
                ? error.message
                : 'Webhook processing failed',
          },
        });
  
        throw error;
      }
    }
  
    private async dispatchEvent(
      payload: PaystackWebhookPayload,
    ) {
      switch (payload.event) {
        case PaystackEventType.CHARGE_SUCCESS:
          await this.handleChargeSuccess(
            payload,
          );
          break;
      
        case PaystackEventType.TRANSFER_SUCCESS:
          await this.handleTransferSuccess(
            payload,
          );
          break;
      
        case PaystackEventType.TRANSFER_FAILED:
          await this.handleTransferFailed(
            payload,
          );
          break;
      
        case PaystackEventType.TRANSFER_REVERSED:
          await this.handleTransferReversed(
            payload,
          );
          break;
      
        default:
          this.logger.debug(
            `Ignoring Paystack event: ${payload.event}`,
          );
      }
    }
  
    private async handleChargeSuccess(
      payload: PaystackWebhookPayload,
    ) {
      const reference =
        payload.data.reference;
    
      if (!reference) {
        throw new BadRequestException(
          'Payment webhook missing reference',
        );
      }
    
      const payment =
        await this.prisma.payment.findFirst({
          where: {
            OR: [
              {
                reference,
              },
              {
                providerReference: reference,
              },
            ],
          },
        });
    
      if (!payment) {
        throw new NotFoundException(
          `Payment not found: ${reference}`,
        );
      }
    
      const amount =
        new Prisma.Decimal(
          payload.data.amount ?? 0,
        )
          .div(100)
          .toFixed(2);
    
      const currency =
        payload.data.currency;
    
      if (!currency) {
        throw new BadRequestException(
          'Payment webhook missing currency',
        );
      }
    
      const updatedPayment =
        await this.paymentsService
          .processSuccessfulPayment(
            payment.id,
            {
              status: 'success',
              reference,
              amount,
              currency,
              paidAt:
                payload.data.paid_at
                  ? new Date(
                      payload.data.paid_at,
                    )
                  : new Date(),
              gatewayResponse:
                payload.data.gateway_response,
            },
          );

      if (updatedPayment.status === 'SUCCESS') {
        await this.transfersService.initiatePayoutForTransaction(
          payment.transactionId,
        );
      }
    }
  
    private async handleTransferSuccess(
      payload: PaystackWebhookPayload,
    ) {
      const reference =
        payload.data.reference;
    
      if (!reference) {
        throw new BadRequestException(
          'Transfer webhook missing reference',
        );
      }
    
      const transfer =
        await this.prisma.transfer.findFirst({
          where: {
            OR: [
              { reference },
              { providerReference: reference },
            ],
          },
        });
    
      if (!transfer) {
        throw new NotFoundException(
          `Transfer not found: ${reference}`,
        );
      }
    
      await this.prisma.$transaction([
        this.prisma.transfer.update({
          where: {
            id: transfer.id,
          },
          data: {
            status: 'SUCCESS',
            completedAt: new Date(),
          },
        }),
    
        this.prisma.transaction.update({
          where: {
            id: transfer.transactionId,
          },
          data: {
            status: 'COMPLETED',
          },
        }),
      ]);
    }
  
    private async handleTransferFailed(
      payload: PaystackWebhookPayload,
    ) {
      const reference =
        payload.data.reference;
    
      if (!reference) {
        throw new BadRequestException(
          'Transfer webhook missing reference',
        );
      }
    
      const transfer =
        await this.prisma.transfer.findFirst({
          where: {
            OR: [
              { reference },
              { providerReference: reference },
            ],
          },
        });
    
      if (!transfer) {
        throw new NotFoundException(
          `Transfer not found: ${reference}`,
        );
      }
    
      await this.prisma.$transaction([
        this.prisma.transfer.update({
          where: {
            id: transfer.id,
          },
          data: {
            status: 'FAILED',
            failureReason:
              payload.data.reason ??
              'Transfer failed',
          },
        }),
    
        this.prisma.transaction.update({
          where: {
            id: transfer.transactionId,
          },
          data: {
            status: 'FAILED',
          },
        }),
      ]);
    }
  
    private async handleTransferReversed(
      payload: PaystackWebhookPayload,
    ) {
      const reference =
        payload.data.reference;
    
      if (!reference) {
        throw new BadRequestException(
          'Transfer webhook missing reference',
        );
      }
    
      const transfer =
        await this.prisma.transfer.findFirst({
          where: {
            OR: [
              { reference },
              { providerReference: reference },
            ],
          },
        });
    
      if (!transfer) {
        throw new NotFoundException(
          `Transfer not found: ${reference}`,
        );
      }
    
      await this.prisma.$transaction([
        this.prisma.transfer.update({
          where: {
            id: transfer.id,
          },
          data: {
            status: 'REVERSED',
            reversedAt: new Date(),
            failureReason:
              payload.data.reason ??
              'Transfer reversed',
          },
        }),
    
        this.prisma.transaction.update({
          where: {
            id: transfer.transactionId,
          },
          data: {
            status: 'REVERSED',
          },
        }),
      ]);
    }
  
    private extractReference(
      payload: PaystackWebhookPayload,
    ) {
      return (
        payload.data.reference ??
        payload.data.transfer_code ??
        undefined
      );
    }
  
    private generateFingerprint(
      payload: Buffer,
    ) {
      return createHash('sha256')
        .update(payload)
        .digest('hex');
    }
  }