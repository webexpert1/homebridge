import {
    Injectable,
    UnauthorizedException,
  } from '@nestjs/common';
  
  import { createHmac, timingSafeEqual } from 'crypto';
  
  @Injectable()
  export class PaystackWebhookProvider {
    verifySignature(
      payload: Buffer,
      signature: string | undefined,
    ): void {
      if (!signature) {
        throw new UnauthorizedException(
          'Missing Paystack webhook signature',
        );
      }
  
      const secret =
        process.env.PAYSTACK_SECRET_KEY;
  
      if (!secret) {
        throw new Error(
          'PAYSTACK_SECRET_KEY is not configured',
        );
      }
  
      const hash = createHmac(
        'sha512',
        secret,
      )
        .update(payload)
        .digest('hex');
  
      const expected = Buffer.from(hash);
      const received = Buffer.from(signature);
  
      if (
        expected.length !== received.length ||
        !timingSafeEqual(expected, received)
      ) {
        throw new UnauthorizedException(
          'Invalid Paystack webhook signature',
        );
      }
    }
  }