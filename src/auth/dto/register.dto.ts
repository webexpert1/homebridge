import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsEmail,
    IsOptional,
    IsString,
    MinLength,
  } from 'class-validator';
  
  export class RegisterDto {
    @ApiProperty({ example: 'test@example.com' })
    @IsEmail()
    email: string;
  
    @ApiProperty({ example: 'Password123!' })
    @IsString()
    @MinLength(8)
    password: string;
  
    @ApiProperty({ example: 'john' })
    @IsString()
    @MinLength(2)
    firstName: string;
  
    @ApiPropertyOptional({ example: 'doe' })
    @IsOptional()
    @IsString()
    lastName?: string;
  }