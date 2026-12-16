import {
    Body,
    Controller,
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
  
  import { CreateQuoteDto } from './dto/create-quote.dto';
  
  import { QuotesService } from './quotes.service';
  
  @ApiTags('Quotes')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Controller('quotes')
  export class QuotesController {
    constructor(
      private readonly quotesService: QuotesService,
    ) {}
  
    @Post()
    @ApiOperation({
      summary: 'Create transfer quote',
    })
    create(
      @Req() req: any,
      @Body() dto: CreateQuoteDto,
    ) {
      return this.quotesService.create(
        req.user.id,
        dto,
      );
    }
  }