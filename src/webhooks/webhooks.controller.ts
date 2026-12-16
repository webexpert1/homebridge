import {
    Controller,
    Headers,
    HttpCode,
    Post,
    Req,
  } from '@nestjs/common';
  
import {
    ApiBearerAuth,
    ApiHeader,
    ApiOperation,
    ApiTags,
  } from '@nestjs/swagger';
  
  import { Request } from 'express';
  
  import { WebhooksService } from './webhooks.service';
  
  @ApiTags('Webhooks')
  @Controller('webhooks')
  export class WebhooksController {
    constructor(
      private readonly webhooksService: WebhooksService,
    ) {}
  
    @Post('paystack')
    @HttpCode(200)
    @ApiOperation({
      summary: 'Paystack webhook receiver',
      description: 'Receives and processes Paystack webhook events (charge.success, transfer.success, transfer.failed, transfer.reversed).',
    })
    @ApiHeader({
      name: 'x-paystack-signature',
      description: 'HMAC SHA512 signature from Paystack',
      required: true,
    })
    async handlePaystackWebhook(
      @Req() req: Request & {
        rawBody?: Buffer;
      },
      @Headers('x-paystack-signature')
      signature: string,
    ) {
      await this.webhooksService.handlePaystackWebhook(
        req.rawBody!,
        signature,
        req.body,
      );
  
      return {
        status: true,
      };
    }
  }