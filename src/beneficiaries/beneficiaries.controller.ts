import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Patch,
    Post,
    Req,
    UseGuards,
  } from '@nestjs/common';
  
  import {
    ApiBearerAuth,
    ApiTags,
  } from '@nestjs/swagger';
  
  import { Request } from 'express';

  interface AuthenticatedRequest extends Request {
    user: { id: string; email: string; role: string };
  }
  
  import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
  
  import { BeneficiariesService } from './beneficiaries.service';
  
  import { CreateBeneficiaryDto } from './dto/create-beneficiary.dto';
  import { UpdateBeneficiaryDto } from './dto/update-beneficiary.dto';
  
  @ApiTags('Beneficiaries')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Controller('beneficiaries')
  export class BeneficiariesController {
    constructor(
      private readonly beneficiariesService: BeneficiariesService,
    ) {}
  
    @Post()
    create(
      @Req() req: AuthenticatedRequest,
      @Body() dto: CreateBeneficiaryDto,
    ) {
      return this.beneficiariesService.create(
        req.user.id,
        dto,
      );
    }
  
    @Get()
    findAll(@Req() req: AuthenticatedRequest) {
      return this.beneficiariesService.findAll(
        req.user.id,
      );
    }
  
    @Get(':id')
    findOne(
      @Req() req: AuthenticatedRequest,
      @Param('id') id: string,
    ) {
      return this.beneficiariesService.findOne(
        req.user.id,
        id,
      );
    }
  
    @Patch(':id')
    update(
      @Req() req: AuthenticatedRequest,
      @Param('id') id: string,
      @Body() dto: UpdateBeneficiaryDto,
    ) {
      return this.beneficiariesService.update(
        req.user.id,
        id,
        dto,
      );
    }
  
    @Delete(':id')
    remove(
      @Req() req: AuthenticatedRequest,
      @Param('id') id: string,
    ) {
      return this.beneficiariesService.remove(
        req.user.id,
        id,
      );
    }
  
    @Post(':id/verify')
    verify(
      @Req() req: AuthenticatedRequest,
      @Param('id') id: string,
    ) {
      return this.beneficiariesService.verify(
        req.user.id,
        id,
      );
    }
  }