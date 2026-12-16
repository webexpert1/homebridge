import {
  Controller,
  ForbiddenException,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from 'src/database/prisma.service';

@ApiTags('Testing')
@Controller('testing')
export class TestingController {
  constructor(private readonly prisma: PrismaService) {}

  private guardNonProduction() {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException(
        'Testing endpoints are not available in production',
      );
    }
  }

  @Post('transfers/:transactionId/simulate-success')
  @ApiOperation({ summary: '[DEV] Simulate transfer payout success' })
  async simulateSuccess(@Param('transactionId') transactionId: string) {
    this.guardNonProduction();

    const transaction = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
      include: { transfer: true },
    });

    if (!transaction) throw new NotFoundException('Transaction not found');
    if (!transaction.transfer) throw new NotFoundException('Transfer not found');

    await this.prisma.$transaction([
      this.prisma.transfer.update({
        where: { id: transaction.transfer.id },
        data: {
          status: 'SUCCESS',
          providerReference:
            transaction.transfer.providerReference ??
            `mock_TRF_${transaction.transfer.reference}`,
          completedAt: new Date(),
        },
      }),
      this.prisma.transaction.update({
        where: { id: transactionId },
        data: { status: 'COMPLETED' },
      }),
    ]);

    return { transactionId, result: 'COMPLETED' };
  }

  @Post('transfers/:transactionId/simulate-failure')
  @ApiOperation({ summary: '[DEV] Simulate transfer payout failure' })
  async simulateFailure(@Param('transactionId') transactionId: string) {
    this.guardNonProduction();

    const transaction = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
      include: { transfer: true },
    });

    if (!transaction) throw new NotFoundException('Transaction not found');
    if (!transaction.transfer) throw new NotFoundException('Transfer not found');

    await this.prisma.$transaction([
      this.prisma.transfer.update({
        where: { id: transaction.transfer.id },
        data: {
          status: 'FAILED',
          failureReason: 'Simulated failure',
        },
      }),
      this.prisma.transaction.update({
        where: { id: transactionId },
        data: { status: 'FAILED' },
      }),
    ]);

    return { transactionId, result: 'FAILED' };
  }
}
