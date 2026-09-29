// import {
//     Body,
//     Controller,
//     Get,
//     Post,
//     Query,
//     Req,
//     UseGuards,
//   } from '@nestjs/common';
//   import {
//     ApiBearerAuth,
//     ApiTags,
//   } from '@nestjs/swagger';
  
//   import { AuthService } from './auth.service';
//   import { LoginDto } from './dto/login.dto';
//   import { RefreshTokenDto } from './dto/refresh-token.dto';
//   import { RegisterDto } from './dto/register.dto';
//   import { JwtAuthGuard } from './guards/jwt-auth.guard';
// import { ForgotPasswordDto } from './dto/forgot-password.dto';
// import { ResetPasswordDto } from './dto/reset-password.dto';
  
//   @ApiTags('Auth')
//   @Controller('auth')
//   export class AuthController {
//     constructor(
//       private readonly authService: AuthService,
//     ) {}
  
//     @Post('register')
//     register(
//       @Body() dto: RegisterDto,
//     ) {
//       return this.authService.register(dto);
//     }
  
//     @Post('login')
//     login(
//       @Body() dto: LoginDto,
//       @Req() req: Request,
//     ) {
//       return this.authService.login(
//         dto, 
//         {
//           userAgent: req.headers['user-agent'],
//           ipAddress: req.headers['x-forwarded-for'],
//         },
//       );
//     }
  
//     @Post('refresh')
//     refresh(
//       @Body() dto: RefreshTokenDto,
//     ) {
//       return this.authService.refresh(
//         dto.refreshToken,
//       );
//     }
  
//     @Post('logout')
//     logout(
//       @Body() dto: RefreshTokenDto,
//     ) {
//       return this.authService.logout(
//         dto.refreshToken,
//       );
//     }
  
//     @Get('verify-email')
//     verifyEmail(
//       @Query('token') token: string,
//     ) {
//       return this.authService.verifyEmail(token);
//     }
  
//     @Post('resend-verification')
//     resendVerification(
//       @Body('email') email: string,
//     ) {
//       return this.authService.resendVerificationEmail(
//         email,
//       );
//     }

//     @Post('forgot-password')
//     forgotPassword(
//       @Body('email') dto: ForgotPasswordDto,
//     ) {
//       return this.authService.forgotPassword(dto.email);
//     } 

//     @Post('reset-password')
//     resetPassord(@Body() dto: ResetPasswordDto) {
//       return this.authService.resetPassword(dto.token, dto.password);
//     }
  
//     @ApiBearerAuth()
//     @UseGuards(JwtAuthGuard)
//     @Get('me')
//     getCurrentUser(@Req() req: any) {
//       return req.user;
//     }
//   }
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { AuthService } from './auth.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @Post('register')
  @ApiOperation({
    summary: 'Register a new user',
    description: 'Creates a new user account and sends an email verification link.',
  })
  @ApiResponse({
    status: 201,
    description: 'User registered successfully.',
  })
  @ApiResponse({
    status: 409,
    description: 'Email is already registered.',
  })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @ApiOperation({
    summary: 'Login',
    description: 'Authenticates a user and creates a session with access and refresh tokens.',
  })
  @ApiResponse({
    status: 200,
    description: 'Login successful.',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or unverified account.',
  })
  login(
    @Body() dto: LoginDto,
    @Req() req: Request,
  ) {
    return this.authService.login(dto, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.headers['x-forwarded-for'],
    });
  }

  @Post('refresh')
  @ApiOperation({
    summary: 'Refresh access token',
    description: 'Rotates the refresh token and issues a new access token.',
  })
  @ApiResponse({
    status: 200,
    description: 'Tokens refreshed successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or expired refresh token.',
  })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @ApiOperation({
    summary: 'Logout',
    description: 'Invalidates the supplied refresh token and ends the session.',
  })
  @ApiResponse({
    status: 200,
    description: 'Logged out successfully.',
  })
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Get('verify-email')
  @ApiOperation({
    summary: 'Verify email address',
    description: "Verifies a user's email address using the verification token.",
  })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired verification token.',
  })
  verifyEmail(@Query('token') token: string) {
    return this.authService.verifyEmail(token);
  }

  @Post('resend-verification')
  @ApiOperation({
    summary: 'Resend verification email',
    description: 'Sends a new email verification link to the user.',
  })
  @ApiResponse({
    status: 200,
    description: 'Verification email sent.',
  })
  // Maximum 3 requests / minute
  @Throttle({
    default: {
      limit: 3,
      ttl: 60_000,
    },
  })
  resendVerification(@Body('email') email: string) {
    return this.authService.resendVerificationEmail(email);
  }

  @Post('forgot-password')
  @ApiOperation({
    summary: 'Request password reset',
    description: 'Sends a password reset link to the supplied email address.',
  })
  @ApiResponse({
    status: 200,
    description: 'Password reset request processed.',
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  @ApiOperation({
    summary: 'Reset password',
    description: "Resets the user's password using a valid password reset token.",
  })
  @ApiResponse({
    status: 200,
    description: 'Password reset successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired reset token.',
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(
      dto.token,
      dto.password,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiOperation({
    summary: 'Get current user',
    description: 'Returns the authenticated user.',
  })
  @ApiResponse({
    status: 200,
    description: 'Authenticated user returned successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getCurrentUser(@Req() req: any) {
    return req.user;
  }

  @ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Get('sessions')
@ApiOperation({
  summary: 'Get active sessions',
  description: 'Returns the authenticated user’s active sessions.',
})
@ApiResponse({
  status: 200,
  description: 'Active sessions retrieved successfully.',
})
@ApiResponse({
  status: 401,
  description: 'Unauthorized.',
})
getSessions(@Req() req: any) {
  return this.authService.getSessions(req.user.id);
}

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Delete('sessions/:id')
@ApiOperation({
  summary: 'Revoke a session',
  description: 'Revokes one of the authenticated user’s active sessions.',
})
@ApiParam({
  name: 'id',
  description: 'Session ID to revoke',
  example: 'clx1234567890',
})
@ApiResponse({
  status: 200,
  description: 'Session revoked successfully.',
})
@ApiResponse({
  status: 401,
  description: 'Unauthorized.',
})
@ApiResponse({
  status: 404,
  description: 'Session not found.',
})
revokeSession(
  @Req() req: any,
  @Param('id') sessionId: string,
) {
  return this.authService.revokeSession(
    req.user.id,
    sessionId,
  );
}
}