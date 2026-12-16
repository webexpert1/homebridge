import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { AuthService } from './auth.service';
import { hashToken } from './utils/token.util';

const mockUser = {
  id: 'user-1',
  email: 'test@example.com',
  passwordHash: bcrypt.hashSync('Password1!', 12),
  firstName: 'Test',
  lastName: 'User',
  role: 'USER',
  emailVerifiedAt: new Date(),
};

const mockPrisma = {
  user: { findUnique: jest.fn(), update: jest.fn() },
  session: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
  emailVerificationToken: {
    findUnique: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  passwordResetToken: {
    findUnique: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  $transaction: jest.fn((ops) => Promise.all(ops)),
};

const mockUsersService = {
  findByEmail: jest.fn(),
  create: jest.fn(),
};

const mockJwtService = {
  signAsync: jest.fn().mockResolvedValue('mock-access-token'),
};

const mockNotificationsService = {
  sendEmailVerification: jest.fn(),
  sendPasswordReset: jest.fn(),
};

function makeService(): AuthService {
  const svc = new (AuthService as any)(
    mockUsersService,
    mockPrisma,
    mockJwtService,
    mockNotificationsService,
  );
  return svc;
}

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  describe('register', () => {
    it('creates user and sends verification email', async () => {
      mockUsersService.create.mockResolvedValue(mockUser);
      mockPrisma.emailVerificationToken.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.emailVerificationToken.create.mockResolvedValue({});

      const result = await service.register({
        email: 'Test@Example.com',
        password: 'Password1!',
        firstName: 'Test',
        lastName: 'User',
      });

      expect(mockUsersService.create).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'test@example.com' }),
      );
      expect(mockNotificationsService.sendEmailVerification).toHaveBeenCalledWith(
        expect.objectContaining({ email: mockUser.email }),
      );
      expect(result.message).toContain('verify your account');
    });

    it('propagates ConflictException when email already exists', async () => {
      mockUsersService.create.mockRejectedValue(
        new ConflictException('An account with this email already exists'),
      );

      await expect(
        service.register({ email: 'test@example.com', password: 'Password1!', firstName: 'Test' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('returns tokens for valid verified credentials', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockPrisma.session.create.mockResolvedValue({});

      const result = await service.login({ email: 'test@example.com', password: 'Password1!' });

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('throws UnauthorizedException for wrong password', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);

      await expect(
        service.login({ email: 'test@example.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for unknown email', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'Password1!' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when email is not verified', async () => {
      mockUsersService.findByEmail.mockResolvedValue({ ...mockUser, emailVerifiedAt: null });

      await expect(
        service.login({ email: 'test@example.com', password: 'Password1!' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    const rawToken = 'valid-refresh-token';

    it('rotates token and returns new tokens', async () => {
      mockPrisma.session.findUnique.mockResolvedValue({
        id: 'session-1',
        refreshTokenHash: hashToken(rawToken),
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        user: mockUser,
      });
      mockPrisma.session.update.mockResolvedValue({});
      mockPrisma.session.create.mockResolvedValue({});

      const result = await service.refresh(rawToken);

      expect(mockPrisma.session.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ revokedAt: expect.any(Date) }) }),
      );
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('throws UnauthorizedException for unknown token', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(null);
      await expect(service.refresh(rawToken)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for revoked token', async () => {
      mockPrisma.session.findUnique.mockResolvedValue({
        id: 'session-1',
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
        user: mockUser,
      });
      await expect(service.refresh(rawToken)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for expired token', async () => {
      mockPrisma.session.findUnique.mockResolvedValue({
        id: 'session-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() - 1000),
        user: mockUser,
      });
      await expect(service.refresh(rawToken)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('revokes the session', async () => {
      mockPrisma.session.findUnique.mockResolvedValue({ id: 'session-1' });
      mockPrisma.session.update.mockResolvedValue({});

      const result = await service.logout('some-token');

      expect(mockPrisma.session.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ revokedAt: expect.any(Date) }) }),
      );
      expect(result.message).toBe('Logged out successfully');
    });

    it('returns success even when token is not found', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(null);

      const result = await service.logout('unknown-token');

      expect(mockPrisma.session.update).not.toHaveBeenCalled();
      expect(result.message).toBe('Logged out successfully');
    });
  });

  describe('verifyEmail', () => {
    it('marks user email as verified', async () => {
      mockPrisma.emailVerificationToken.findUnique.mockResolvedValue({
        id: 'tok-1',
        userId: 'user-1',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.emailVerificationToken.update.mockResolvedValue({});

      const result = await service.verifyEmail('valid-token');
      expect(result.message).toBe('Email verified successfully');
    });

    it('throws BadRequestException for unknown token', async () => {
      mockPrisma.emailVerificationToken.findUnique.mockResolvedValue(null);
      await expect(service.verifyEmail('bad-token')).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException for already-used token', async () => {
      mockPrisma.emailVerificationToken.findUnique.mockResolvedValue({
        id: 'tok-1',
        userId: 'user-1',
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      });
      await expect(service.verifyEmail('used-token')).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException for expired token', async () => {
      mockPrisma.emailVerificationToken.findUnique.mockResolvedValue({
        id: 'tok-1',
        userId: 'user-1',
        usedAt: null,
        expiresAt: new Date(Date.now() - 1000),
      });
      await expect(service.verifyEmail('expired-token')).rejects.toThrow(BadRequestException);
    });
  });

  describe('resetPassword', () => {
    it('resets password with valid token', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: 'rst-1',
        userId: 'user-1',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.passwordResetToken.update.mockResolvedValue({});

      const result = await service.resetPassword('valid-token', 'NewPassword1!');
      expect(result.message).toBe('Password reset successfully');
    });

    it('throws BadRequestException for expired reset token', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: 'rst-1',
        userId: 'user-1',
        usedAt: null,
        expiresAt: new Date(Date.now() - 1000),
      });
      await expect(service.resetPassword('expired', 'NewPassword1!')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
