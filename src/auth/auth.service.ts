import {
    BadRequestException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
  } from '@nestjs/common';
  import { JwtService } from '@nestjs/jwt';
  import * as bcrypt from 'bcrypt';
  import { PrismaService } from '../database/prisma.service';
  import { UsersService } from '../users/users.service';
  import { LoginDto } from './dto/login.dto';
  import { RegisterDto } from './dto/register.dto';
  import {
    generateSecureToken,
    hashToken,
  } from './utils/token.util';
import { NotificationsService } from 'src/notifications/notifications.service';
  
  @Injectable()
  export class AuthService {
    constructor(
      private readonly usersService: UsersService,
      private readonly prisma: PrismaService,
      private readonly jwtService: JwtService,
      private readonly notificationsService: NotificationsService,
    ) {}
  
    async register(dto: RegisterDto) {
      const email = dto.email.toLowerCase().trim();
  
      const passwordHash = await bcrypt.hash(dto.password, 12);
  
      const user = await this.usersService.create({
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName?.trim(),
      });
  
      // await this.createEmailVerificationToken(user.id);
  
      // return {
      //   message:
      //     'Account created successfully. Please verify your email.',
      // };
      const verificationToken =
        await this.createEmailVerificationToken(
          user.id,
        );

      await this.notificationsService.sendEmailVerification({
        email: user.email,
        firstName: user.firstName,
        token: verificationToken,
      });

      return {
        message:
          'Account created successfully. Please check your email to verify your account.',
      };
    }
  
    async login(
      dto: LoginDto,
      metaData?: {
        userAgent?: string;
        ipAddress?: string;
        deviceName?: string
      }) {
      const email = dto.email.toLowerCase().trim();
  
      const user = await this.usersService.findByEmail(email);
  
      if (!user) {
        throw new UnauthorizedException(
          'Invalid email or password',
        );
      }
  
      const passwordValid = await bcrypt.compare(
        dto.password,
        user.passwordHash,
      );
  
      if (!passwordValid) {
        throw new UnauthorizedException(
          'Invalid email or password',
        );
      }
  
      if (!user.emailVerifiedAt) {
        throw new UnauthorizedException(
          'Please verify your email before logging in',
        );
      }
  
      return this.issueTokens(user);
    }
  
    async refresh(refreshToken: string) {
      const tokenHash = hashToken(refreshToken);
  
      const session = await this.prisma.session.findUnique({
        where: { refreshTokenHash: tokenHash },
        include: { user: true },
      });
  
      if (!session) {
        throw new UnauthorizedException('Invalid refresh token');
      }
  
      if (session.revokedAt) {
        throw new UnauthorizedException('Refresh token has been revoked');
      }
  
      if (session.expiresAt < new Date()) {
        throw new UnauthorizedException('Refresh token has expired');
      }
  
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
  
      return this.issueTokens(session.user);
    }
  
    async logout(refreshToken: string) {
      const tokenHash = hashToken(refreshToken);
  
      const session = await this.prisma.session.findUnique({
        where: { refreshTokenHash: tokenHash },
      });
  
      if (!session) {
        return { message: 'Logged out successfully' };
      }
  
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
  
      return { message: 'Logged out successfully' };
    }
  
    async verifyEmail(token: string) {
      const tokenHash = hashToken(token);
  
      const verificationToken =
        await this.prisma.emailVerificationToken.findUnique({
          where: {
            tokenHash,
          },
        });
  
      if (!verificationToken) {
        throw new BadRequestException(
          'Invalid verification token',
        );
      }
  
      if (verificationToken.usedAt) {
        throw new BadRequestException(
          'Verification token has already been used',
        );
      }
  
      if (verificationToken.expiresAt < new Date()) {
        throw new BadRequestException(
          'Verification token has expired',
        );
      }
  
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: {
            id: verificationToken.userId,
          },
          data: {
            emailVerifiedAt: new Date(),
          },
        }),
  
        this.prisma.emailVerificationToken.update({
          where: {
            id: verificationToken.id,
          },
          data: {
            usedAt: new Date(),
          },
        }),
      ]);
  
      return {
        message: 'Email verified successfully',
      };
    }
  
    async forgotPassword(email: string) {
      const normalizedEmail =
        email.toLowerCase().trim();
    
      const user =
        await this.usersService.findByEmail(
          normalizedEmail,
        );
    
      // Always return the same response.
      // This prevents account enumeration.
      if (!user) {
        return {
          message:
            'If an account exists for this email, a password reset link will be sent.',
        };
      }
    
      // Invalidate previous reset tokens.
      await this.prisma.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: {
          usedAt: new Date(),
        },
      });
    
      const token = generateSecureToken();
    
      const tokenHash = hashToken(token);
    
      const expiresAt = new Date();
    
      expiresAt.setMinutes(
        expiresAt.getMinutes() + 30,
      );
    
      await this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    
      await this.notificationsService.sendPasswordReset({
        email: user.email,
        firstName: user.firstName,
        token,
      });
    
      return {
        message:
          'If an account exists for this email, a password reset link will be sent.',
      };
    }
    
    async resetPassword(token: string, password: string) {
      const tokenHash = hashToken(token);

      const resetToken = await this.prisma.passwordResetToken.findUnique({
        where: { tokenHash },
      });

      if (!resetToken) {
        throw new BadRequestException('Invalid password reset token');
      }

      if (resetToken.usedAt) {
        throw new BadRequestException('Password reset token has already been used');
      }

      if (resetToken.expiresAt < new Date()) {
        throw new BadRequestException('Password reset token has expired');
      }

      const passwordHash = await bcrypt.hash(password, 12);

      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: resetToken.userId },
          data: { passwordHash },
        }),
        this.prisma.passwordResetToken.update({
          where: { id: resetToken.id },
          data: { usedAt: new Date() },
        }),
      ]);

      return { message: 'Password reset successfully' };
    }

    async getSessions(userId: string) {
      return this.prisma.session.findMany({
        where: {
          userId,
          revokedAt: null,
          expiresAt: {
            gt: new Date(),
          },
        },
    
        select: {
          id: true,
          deviceName: true,
          userAgent: true,
          ipAddress: true,
          lastUsedAt: true,
          createdAt: true,
          expiresAt: true,
        },
    
        orderBy: {
          lastUsedAt: 'desc',
        },
      });
    }

    async revokeSession(
      userId: string,
      sessionId: string,
    ) {
      const session =
        await this.prisma.session.findFirst({
          where: {
            id: sessionId,
            userId,
            revokedAt: null,
          },
        });
    
      if (!session) {
        throw new NotFoundException(
          'Session not found',
        );
      }
    
      await this.prisma.session.update({
        where: {
          id: session.id,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    
      return {
        message: 'Session revoked successfully',
      };
    }

    async resendVerificationEmail(email: string) {
      const user =
        await this.usersService.findByEmail(
          email.toLowerCase().trim(),
        );
  
      // Don't reveal whether an email exists.
      if (!user) {
        return {
          message:
            'If the account exists, a verification email will be sent.',
        };
      }
  
      if (user.emailVerifiedAt) {
        return {
          message: 'Email is already verified.',
        };
      }
  
      // await this.createEmailVerificationToken(user.id);
  
      // return {
      //   message:
      //     'If the account exists, a verification email will be sent.',
      // };
      const verificationToken =
        await this.createEmailVerificationToken(
          user.id,
        );

      await this.notificationsService.sendEmailVerification({
        email: user.email,
        firstName: user.firstName,
        token: verificationToken,
      });

      return {
        message:
          'If the account exists, a verification email will be sent.',
      };
    }
  
    private async issueTokens(
      user: {
        id: string;
        email: string;
        role: string;
      },
      metadata?: {
        userAgent?: string;
        ipAddress?: string;
        deviceName?: string
      }
    ) {
      const payload = {
        sub: user.id,
        email: user.email,
        role: user.role,
      };
  
      const accessToken =
        await this.jwtService.signAsync(payload, {
          secret: process.env.JWT_SECRET,
          expiresIn:
            (process.env.ACCESS_TOKEN_EXPIRES_IN || '15m') as any,
        });
  
      const refreshToken = generateSecureToken();
      const refreshTokenHash = hashToken(refreshToken);
  
      const expiresAt = new Date();
  
      expiresAt.setDate(
        expiresAt.getDate() + 7,
      );
  
      await this.prisma.session.create({
        data: {
          userId: user.id,
          refreshTokenHash,
          expiresAt,
          deviceName: metadata?.deviceName,
          userAgent: metadata?.userAgent,
          ipAddress: metadata?.ipAddress,
          lastUsedAt: new Date(),
        },
      });
  
      return {
        accessToken,
        refreshToken,
      };
    }
  
    private async createEmailVerificationToken(
      userId: string,
    ) {
      // Invalidate previous unused verification tokens.
      await this.prisma.emailVerificationToken.updateMany({
        where: {
          userId,
          usedAt: null,
        },
        data: {
          usedAt: new Date(),
        },
      });
  
      const token = generateSecureToken();
      const tokenHash = hashToken(token);
  
      const expiresAt = new Date();
  
      expiresAt.setHours(
        expiresAt.getHours() + 24,
      );
  
      await this.prisma.emailVerificationToken.create({
        data: {
          userId,
          tokenHash,
          expiresAt,
        },
      });
  
      // Email provider will be connected here.
      console.log(
        `Email verification token: ${token}`,
      );
  
      return token;
    }
  }