import {
    Body,
    Controller,
    Get,
    Param,
    Post,
    Query,
    Req,
    UseGuards,
  } from '@nestjs/common';
  
  import {
    ApiBearerAuth,
    ApiOperation,
    ApiTags,
  } from '@nestjs/swagger';
  
  import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
  import { PaymentsService } from './payments.service';
  import { InitializePaymentDto } from './dto/initialize-payment.dto';
  
  @ApiTags('Payments')
  @Controller('payments')
  export class PaymentsController {
    constructor(
      private readonly paymentsService: PaymentsService,
    ) {}

    @Get('callback')
    @ApiOperation({ summary: 'Flutterwave payment redirect callback' })
    callback(
      @Query('tx_ref') txRef: string,
      @Query('transaction_id') transactionId: string,
      @Query('status') status: string,
    ) {
      return this.paymentsService.handleCallback(txRef, transactionId, status);
    }

    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @Post('initialize')
    @ApiOperation({ summary: 'Initialize payment for a transfer' })
    initialize(
      @Req() req: any,
      @Body() dto: InitializePaymentDto,
    ) {
      return this.paymentsService.initialize(req.user.id, dto.transactionId);
    }
  
    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @Get(':reference')
    @ApiOperation({ summary: 'Get payment' })
    findOne(
      @Req() req: any,
      @Param('reference') reference: string,
    ) {
      return this.paymentsService.findOne(req.user.id, reference);
    }
  
    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @Post(':reference/verify')
    @ApiOperation({ summary: 'Verify payment' })
    verify(
      @Req() req: any,
      @Param('reference') reference: string,
      @Query('transaction_id') transactionId?: string,
    ) {
      return this.paymentsService.verify(req.user.id, reference, transactionId);
    }
  }