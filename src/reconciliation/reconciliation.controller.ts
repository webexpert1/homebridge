import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    ParseUUIDPipe,
    Post,
    Query,
    Req,
    UseGuards,
  } from '@nestjs/common';
  import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
  import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
  import { AdminGuard } from '../auth/guards/admin.guard';
  import { ReconciliationService } from './reconciliation.service';
  import { IsString, MinLength } from 'class-validator';
  
  class ResolveIssueDto {
    @IsString()
    @MinLength(5)
    resolutionNote: string;
  }
  
  @ApiTags('Admin Reconciliation')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  @Controller('admin/reconciliation')
  export class ReconciliationController {
    constructor(
      private readonly reconciliationService: ReconciliationService,
    ) {}
  
    @Post('paystack/run')
    runPaystackReconciliation() {
      return this.reconciliationService.runPaystackReconciliation();
    }
  
    @Get('issues')
    listIssues(
      @Query('page', new ParseIntPipe({ optional: true })) page = 1,
      @Query('limit', new ParseIntPipe({ optional: true })) limit = 50,
    ) {
      return this.reconciliationService.listOpenIssues(page, limit);
    }
  
    @Post('issues/:id/resolve')
    resolveIssue(
      @Req() req: any,
      @Param('id') id: string,
      @Body() dto: ResolveIssueDto,
    ) {
      return this.reconciliationService.resolveIssue(
        id,
        dto.resolutionNote,
        {
          id: req.user.id,
          role: req.user.role,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        },
      );
    }
  }