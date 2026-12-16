import {
    ConflictException,
    Injectable,
    InternalServerErrorException,
  } from '@nestjs/common';
  import { createHash } from 'crypto';
  import { Prisma } from '@prisma/client';
  import { PrismaService } from 'src/database/prisma.service';
  
  interface IdempotencyOptions {
    userId: string;
    key: string;
    endpoint: string;
    request: unknown;
    ttlHours?: number;
  }
  
  @Injectable()
  export class IdempotencyService {
    constructor(private readonly prisma: PrismaService) {}
  
    async execute<T>(
      options: IdempotencyOptions,
      operation: () => Promise<T>,
    ): Promise<T> {
      const {
        userId,
        key,
        endpoint,
        request,
        ttlHours = 24,
      } = options;
  
      const requestHash = createHash('sha256')
        .update(this.canonicalize(request))
        .digest('hex');
  
      const where = {
        userId_key_endpoint: { userId, key, endpoint },
      };
  
      // Remove expired keys before attempting to reserve this key.
      await this.prisma.idempotencyKey.deleteMany({
        where: {
          userId,
          key,
          endpoint,
          expiresAt: { lte: new Date() },
        },
      });
  
      let reserved = false;
  
      try {
        await this.prisma.idempotencyKey.create({
          data: {
            userId,
            key,
            endpoint,
            requestHash,
            expiresAt: new Date(
              Date.now() + ttlHours * 60 * 60 * 1000,
            ),
          },
        });
        reserved = true;
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        ) {
          throw error;
        }
      }
  
      if (!reserved) {
        const existing = await this.prisma.idempotencyKey.findUnique({
          where,
        });
  
        if (!existing) {
          throw new ConflictException(
            'Request is already being processed; retry shortly',
          );
        }
  
        if (existing.requestHash !== requestHash) {
          throw new ConflictException(
            'Idempotency key was already used with a different request',
          );
        }
  
        if (existing.response !== null) {
          return existing.response as T;
        }
  
        throw new ConflictException(
          'Request with this idempotency key is still processing',
        );
      }
  
      try {
        const result = await operation();
  
        await this.prisma.idempotencyKey.update({
          where,
          data: {
            response: JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue,
            statusCode: 200,
          },
        });
  
        return result;
      } catch (error) {
        // Safe only when the operation has not triggered an uncertain
        // external side effect. For provider operations, keep a durable
        // operation state and reconcile before retrying.
        await this.prisma.idempotencyKey.deleteMany({
          where: { userId, key, endpoint },
        });
  
        throw error;
      }
    }
  
    private canonicalize(value: unknown): string {
      if (value === null || typeof value !== 'object') {
        return JSON.stringify(value);
      }
  
      if (Array.isArray(value)) {
        return `[${value.map((item) => this.canonicalize(item)).join(',')}]`;
      }
  
      const object = value as Record<string, unknown>;
      const keys = Object.keys(object).sort();
  
      return `{${keys
        .map(
          (key) =>
            `${JSON.stringify(key)}:${this.canonicalize(object[key])}`,
        )
        .join(',')}}`;
    }
  }