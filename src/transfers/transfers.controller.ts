import {
  BadRequestException,
    Body,
    Controller,
    Get,
    Headers,
    Param,
    Post,
    Req,
    UseGuards,
  } from '@nestjs/common';
  import {
    ApiBearerAuth,
    ApiOperation,
    ApiTags,
  } from '@nestjs/swagger';
  
  import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
  import { TransfersService } from './transfers.service';
  import { CreateTransferDto } from './dto/create-transfer.dto';
import { IdempotencyService } from 'src/idempotency/idempotency.service';
  
  @ApiTags('Transfers')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Controller('transfers')
  export class TransfersController {
    constructor(
      private readonly transfersService: TransfersService,
      private readonly idempotencyService: IdempotencyService,
    ) {}
  
    @Post()
    @ApiOperation({
      summary: 'Create a money transfer',
    })
    create(
    @Req() req: any,
    @Body() dto: CreateTransferDto,
    @Headers('idempotency-key') key?: string,
  ) {
    if (!key || key.length < 16 || key.length > 128) {
      throw new BadRequestException(
        'A valid Idempotency-Key header is required',
      );
    }

  return this.idempotencyService.execute(
    {
      userId: req.user.id,
      key,
      endpoint: 'POST:/api/v1/transfers',
      request: dto,
    },
    () => this.transfersService.create(req.user.id, dto),
    );
  }
  
    @Get()
    @ApiOperation({
      summary: 'List user transfers',
    })
    findAll(@Req() req: any) {
      return this.transfersService.findAll(
        req.user.id,
      );
    }
  
    @Get(':id')
    @ApiOperation({
      summary: 'Get transfer',
    })
    findOne(
      @Req() req: any,
      @Param('id') id: string,
    ) {
      return this.transfersService.findOne(
        req.user.id,
        id,
      );
    }
  }
