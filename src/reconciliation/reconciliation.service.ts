import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuditService } from 'src/audit/audit.service';
import { PrismaService } from 'src/database/prisma.service';

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async runPaystackReconciliation() {
    const run = await this.prisma.reconciliationRun.create({
      data: {
        provider: 'PAYSTACK',
        status: 'RUNNING',
      },
    });

    let checkedCount = 0;
    let issueCount = 0;

    try {
      const paymentCutoff = new Date(Date.now() - 15 * 60 * 1000);
      const transferCutoff = new Date(Date.now() - 20 * 60 * 1000);

      const [stalePayments, staleTransfers, inconsistentTransactions] =
        await Promise.all([
          this.prisma.payment.findMany({
            where: {
              provider: 'PAYSTACK',
              status: { in: ['PENDING', 'PROCESSING'] },
              createdAt: { lt: paymentCutoff },
            },
            include: { transaction: true },
            take: 500,
            orderBy: { createdAt: 'asc' },
          }),

          this.prisma.transfer.findMany({
            where: {
              provider: 'PAYSTACK',
              status: { in: ['PENDING', 'PROCESSING'] },
              createdAt: { lt: transferCutoff },
            },
            include: { transaction: true },
            take: 500,
            orderBy: { createdAt: 'asc' },
          }),

          this.prisma.transaction.findMany({
            where: {
              OR: [
                {
                  status: 'COMPLETED',
                  transfer: { is: { status: { not: 'SUCCESS' } } },
                },
                {
                  status: 'TRANSFER_PENDING',
                  payment: { is: { status: { not: 'SUCCESS' } } },
                },
              ],
            },
            include: { payment: true, transfer: true },
            take: 500,
            orderBy: { createdAt: 'asc' },
          }),
        ]);

      checkedCount =
        stalePayments.length +
        staleTransfers.length +
        inconsistentTransactions.length;

      for (const payment of stalePayments) {
        await this.recordIssue({
          runId: run.id,
          transactionId: payment.transactionId,
          paymentId: payment.id,
          provider: payment.provider,
          reference: payment.reference,
          issueType: 'STALE_PAYMENT',
          localStatus: payment.status,
          details: {
            createdAt: payment.createdAt.toISOString(),
          },
        });
        issueCount++;
      }

      for (const transfer of staleTransfers) {
        await this.recordIssue({
          runId: run.id,
          transactionId: transfer.transactionId,
          transferId: transfer.id,
          provider: transfer.provider,
          reference: transfer.reference,
          issueType: 'STALE_TRANSFER',
          localStatus: transfer.status,
          details: {
            providerReference: transfer.providerReference,
            createdAt: transfer.createdAt.toISOString(),
          },
        });
        issueCount++;
      }

      for (const transaction of inconsistentTransactions) {
        await this.recordIssue({
          runId: run.id,
          transactionId: transaction.id,
          paymentId: transaction.payment?.id,
          transferId: transaction.transfer?.id,
          provider: 'PAYSTACK',
          reference: transaction.reference,
          issueType: 'TRANSACTION_STATUS_MISMATCH',
          localStatus: transaction.status,
          details: {
            paymentStatus: transaction.payment?.status ?? null,
            transferStatus: transaction.transfer?.status ?? null,
          },
        });
        issueCount++;
      }

      const status = issueCount
        ? 'COMPLETED_WITH_ISSUES'
        : 'COMPLETED';

      await this.prisma.reconciliationRun.update({
        where: { id: run.id },
        data: {
          status,
          checkedCount,
          issueCount,
          completedAt: new Date(),
        },
      });

      return {
        runId: run.id,
        status,
        checkedCount,
        issueCount,
      };
    } catch (error) {
      this.logger.error(
        `Reconciliation run ${run.id} failed`,
        error instanceof Error ? error.stack : undefined,
      );

      await this.prisma.reconciliationRun.update({
        where: { id: run.id },
        data: {
          status: 'FAILED',
          checkedCount,
          issueCount,
          errorMessage: 'Reconciliation failed; inspect server logs',
          completedAt: new Date(),
        },
      });

      throw error;
    }
  }

  private async recordIssue(input: {
    runId: string;
    transactionId?: string;
    paymentId?: string;
    transferId?: string;
    provider: string;
    reference: string;
    issueType: string;
    localStatus?: string;
    providerStatus?: string;
    details?: Record<string, unknown>;
  }) {
    // Avoid creating multiple open issues for the same reference and type.
    const existing = await this.prisma.reconciliationIssue.findFirst({
      where: {
        provider: input.provider,
        reference: input.reference,
        issueType: input.issueType,
        status: 'OPEN',
      },
    });

    if (existing) {
      return this.prisma.reconciliationIssue.update({
        where: { id: existing.id },
        data: {
          runId: input.runId,
          localStatus: input.localStatus,
          providerStatus: input.providerStatus,
          details: input.details as any,
        },
      });
    }

    return this.prisma.reconciliationIssue.create({
      data: {
        ...input,
        details: input.details as any,
      },
    });
  }

  async listOpenIssues(page = 1, limit = 50) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 100);

    const where = { status: 'OPEN' as const };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.reconciliationIssue.findMany({
        where,
        include: {
          run: {
            select: { id: true, startedAt: true, status: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      this.prisma.reconciliationIssue.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  async resolveIssue(
    issueId: string,
    resolutionNote: string,
    actor: {
      id: string;
      role: string;
      ipAddress?: string;
      userAgent?: string;
      requestId?: string;
    },
  ) {
    const note = resolutionNote.trim();
  
    if (note.length < 10) {
      throw new BadRequestException(
        'Provide a resolution note of at least 10 characters',
      );
    }
  
    return this.prisma.$transaction(async (tx) => {
      const issue = await tx.reconciliationIssue.findUnique({
        where: { id: issueId },
      });
  
      if (!issue) {
        throw new NotFoundException(
          'Reconciliation issue not found',
        );
      }
  
      if (issue.status !== 'OPEN') {
        throw new BadRequestException(
          'Only open issues can be resolved',
        );
      }
  
      const updated = await tx.reconciliationIssue.updateMany({
        where: {
          id: issueId,
          status: 'OPEN',
        },
        data: {
          status: 'RESOLVED',
          resolutionNote: note,
          resolvedAt: new Date(),
        },
      });
  
      if (updated.count !== 1) {
        throw new BadRequestException(
          'Issue was resolved concurrently; reload and retry',
        );
      }
  
      await this.auditService.record(
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: 'reconciliation.issue.resolved',
          entityType: 'ReconciliationIssue',
          entityId: issue.id,
          reason: note,
          beforeState: {
            status: issue.status,
            issueType: issue.issueType,
          },
          afterState: {
            status: 'RESOLVED',
            issueType: issue.issueType,
            resolutionNote: note,
          },
          metadata: {
            runId: issue.runId,
            transactionId: issue.transactionId,
            paymentId: issue.paymentId,
            transferId: issue.transferId,
            reference: issue.reference,
          },
          requestId: actor.requestId,
          ipAddress: actor.ipAddress,
          userAgent: actor.userAgent,
        },
        tx,
      );
  
      return tx.reconciliationIssue.findUniqueOrThrow({
        where: { id: issue.id },
      });
    });
  }
  
}