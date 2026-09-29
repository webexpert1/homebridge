import {
    Body,
    Controller,
    Get,
    Post,
    Query,
    Req,
    UseGuards,
  } from '@nestjs/common';
  import {
    ApiBearerAuth,
    ApiTags,
  } from '@nestjs/swagger';
  
  import { AuthService } from './auth.service';
  import { LoginDto } from './dto/login.dto';
  import { RefreshTokenDto } from './dto/refresh-token.dto';
  import { RegisterDto } from './dto/register.dto';
  import { JwtAuthGuard } from './guards/jwt-auth.guard';
  
  @ApiTags('Auth')
  @Controller('auth')
  export class AuthController {
    constructor(
      private readonly authService: AuthService,
    ) {}
  
    @Post('register')
    register(
      @Body() dto: RegisterDto,
    ) {
      return this.authService.register(dto);
    }
  
    @Post('login')
    login(
      @Body() dto: LoginDto,
    ) {
      return this.authService.login(dto);
    }
  
    @Post('refresh')
    refresh(
      @Body() dto: RefreshTokenDto,
    ) {
      return this.authService.refresh(
        dto.refreshToken,
      );
    }
  
    @Post('logout')
    logout(
      @Body() dto: RefreshTokenDto,
    ) {
      return this.authService.logout(
        dto.refreshToken,
      );
    }
  
    @Get('verify-email')
    verifyEmail(
      @Query('token') token: string,
    ) {
      return this.authService.verifyEmail(token);
    }
  
    @Post('resend-verification')
    resendVerification(
      @Body('email') email: string,
    ) {
      return this.authService.resendVerificationEmail(
        email,
      );
    }
  
    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @Get('me')
    getCurrentUser(@Req() req: any) {
      return req.user;
    }
  }