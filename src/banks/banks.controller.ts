import {
    Controller,
    Get,
    Param,
  } from '@nestjs/common';
  import {
    ApiOperation,
    ApiParam,
    ApiTags,
  } from '@nestjs/swagger';
  
  import { BanksService } from './banks.service';
  
  @ApiTags('Banks')
  @Controller('banks')
  export class BanksController {
    constructor(
      private readonly banksService: BanksService,
    ) {}
  
    @Get()
    @ApiOperation({
      summary: 'Get Nigerian banks',
    })
    findAll() {
      return this.banksService.findAll();
    }

    @Get(':code')
  @ApiOperation({
    summary: 'Get Nigerian bank by code',
  })
  @ApiParam({
    name: 'code',
    example: '058',
  })
  findByCode(
    @Param('code') code: string,
  ) {
    return this.banksService.findByCode(code);
  }
  
  }