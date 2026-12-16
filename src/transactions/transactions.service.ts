import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/database/prisma.service';
import { ListTransactionsDto } from './dto/list-transactions.dto';
import { TransactionStatus } from '@prisma/client';
import { AuditService } from 'src/audit/audit.service';

const ALLOWED_MANUAL_STATUSES: TransactionStatus[] = [
  'FAILED',
  'CANCELLED',
  'REVERSED',
];

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(userId: string, query: ListTransactionsDto) {
    const page = Math.max(query.page ?? 1, 1);
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);

    const where = {
      userId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.reference
        ? { reference: { contains: query.reference } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          reference: true,
          type: true,
          status: true,
          sourceCurrency: true,
          sourceAmount: true,
          destinationCurrency: true,
          destinationAmount: true,
          exchangeRate: true,
          feeAmount: true,
          feeCurrency: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(userId: string, id: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, userId },
      include: {
        payment: {
          select: {
            reference: true,
            provider: true,
            amount: true,
            currency: true,
            status: true,
            paidAt: true,
            failureReason: true,
          },
        },
        transfer: {
          select: {
            reference: true,
            provider: true,
            amount: true,
            currency: true,
            status: true,
            initiatedAt: true,
            completedAt: true,
            reversedAt: true,
            failureReason: true,
          },
        },
        beneficiary: {
          select: {
            name: true,
            bankName: true,
            accountNumber: true,
          },
        },
      },
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return transaction;
  }

  async findReceipt(userId: string, id: string) {
    const transaction = await this.findOne(userId, id);

    return {
      receiptNumber: transaction.reference,
      type: transaction.type,
      status: transaction.status,
      createdAt: transaction.createdAt,
      source: {
        amount: transaction.sourceAmount.toString(),
        currency: transaction.sourceCurrency,
      },
      destination: {
        amount: transaction.destinationAmount.toString(),
        currency: transaction.destinationCurrency,
      },
      exchangeRate: transaction.exchangeRate.toString(),
      fee: {
        amount: transaction.feeAmount.toString(),
        currency: transaction.feeCurrency,
      },
      beneficiary: transaction.beneficiary,
      payment: transaction.payment,
      transfer: transaction.transfer,
    };
  }

  async manuallyChangeStatus(
    transactionId: string,
    nextStatus: TransactionStatus,
    actor: {
      id: string;
      role: string;
      ipAddress?: string;
      userAgent?: string;
      requestId?: string;
    },
    reason: string,
  ) {
    if (!ALLOWED_MANUAL_STATUSES.includes(nextStatus)) {
      throw new BadRequestException(
        'This status cannot be set manually',
      );
    }
  
    if (reason.trim().length < 10) {
      throw new BadRequestException(
        'Provide a reason of at least 10 characters',
      );
    }
  
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.transaction.findUnique({
        where: { id: transactionId },
      });
  
      if (!current) {
        throw new NotFoundException('Transaction not found');
      }
  
      // Do not silently overwrite a state that another worker changed.
      const updated = await tx.transaction.updateMany({
        where: {
          id: transactionId,
          status: current.status,
        },
        data: { status: nextStatus },
      });
  
      if (updated.count !== 1) {
        throw new BadRequestException(
          'Transaction status changed concurrently; reload and retry',
        );
      }
  
      await this.auditService.record(
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: 'transaction.status.manually_changed',
          entityType: 'Transaction',
          entityId: current.id,
          reason: reason.trim(),
          beforeState: {
            status: current.status,
          },
          afterState: {
            status: nextStatus,
          },
          requestId: actor.requestId,
          ipAddress: actor.ipAddress,
          userAgent: actor.userAgent,
        },
        tx,
      );
  
      return tx.transaction.findUniqueOrThrow({
        where: { id: current.id },
      });
    });
  }
  
}