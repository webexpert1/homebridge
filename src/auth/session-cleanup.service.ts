import {
    Injectable,
    Logger,
  } from '@nestjs/common';
  import { Cron } from '@nestjs/schedule';
  
  import { PrismaService } from '../database/prisma.service';
  
  @Injectable()
  export class SessionCleanupService {
    private readonly logger =
      new Logger(SessionCleanupService.name);
  
    constructor(
      private readonly prisma: PrismaService,
    ) {}
    @Cron('0 3 * * *')
    async cleanup() {
    const now = new Date();

    const [
        sessions,
        verificationTokens,
        resetTokens,
    ] = await Promise.all([
        this.prisma.session.deleteMany({
        where: {
            OR: [
            {
                expiresAt: {
                lt: now,
                },
            },
            {
                revokedAt: {
                not: null,
                },
            },
            ],
        },
        }),

        this.prisma.emailVerificationToken.deleteMany({
        where: {
            OR: [
            {
                expiresAt: {
                lt: now,
                },
            },
            {
                usedAt: {
                not: null,
                },
            },
            ],
        },
        }),

        this.prisma.passwordResetToken.deleteMany({
        where: {
            OR: [
            {
                expiresAt: {
                lt: now,
                },
            },
            {
                usedAt: {
                not: null,
                },
            },
            ],
        },
        }),
    ]);

    this.logger.log(
        `Cleanup: sessions=${sessions.count}, verification=${verificationTokens.count}, reset=${resetTokens.count}`,
    );
    }
  }