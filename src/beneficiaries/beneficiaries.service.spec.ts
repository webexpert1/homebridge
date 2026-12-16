import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { BeneficiariesService } from './beneficiaries.service';

const mockBank = { code: '058', name: 'GTBank' };

const mockBeneficiary = {
  id: 'ben-1',
  userId: 'user-1',
  name: 'John Doe',
  accountNumber: '0123456789',
  bankCode: '058',
  bankName: 'GTBank',
  status: 'UNVERIFIED',
  providerRecipientCode: null,
};

const mockPrisma = {
  beneficiary: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

const mockBanksService = {
  findByCode: jest.fn(),
};

const mockVerificationProvider = {
  verifyAccount: jest.fn(),
};

function makeService(): BeneficiariesService {
  return new (BeneficiariesService as any)(
    mockPrisma,
    mockBanksService,
    mockVerificationProvider,
  );
}

describe('BeneficiariesService', () => {
  let service: BeneficiariesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  describe('create', () => {
    it('throws NotFoundException when bank code is invalid', async () => {
      mockBanksService.findByCode.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          name: 'John',
          accountNumber: '0123456789',
          bankCode: 'XXX',
          state: 'Lagos',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException when beneficiary already exists', async () => {
      mockBanksService.findByCode.mockResolvedValue(mockBank);
      mockPrisma.beneficiary.findUnique.mockResolvedValue(mockBeneficiary);

      await expect(
        service.create('user-1', {
          name: 'John',
          accountNumber: '0123456789',
          bankCode: '058',
          state: 'Lagos',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates beneficiary with UNVERIFIED status', async () => {
      mockBanksService.findByCode.mockResolvedValue(mockBank);
      mockPrisma.beneficiary.findUnique.mockResolvedValue(null);
      mockPrisma.beneficiary.create.mockResolvedValue(mockBeneficiary);

      const result = await service.create('user-1', {
        name: 'John',
        accountNumber: '0123456789',
        bankCode: '058',
        state: 'Lagos',
      });

      expect(mockPrisma.beneficiary.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'UNVERIFIED', userId: 'user-1' }),
        }),
      );
      expect(result.status).toBe('UNVERIFIED');
    });
  });

  describe('verify', () => {
    it('throws NotFoundException when beneficiary not found', async () => {
      mockPrisma.beneficiary.findFirst.mockResolvedValue(null);
      await expect(service.verify('user-1', 'ben-x')).rejects.toThrow(NotFoundException);
    });

    it('sets status to VERIFIED on successful verification', async () => {
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);
      mockVerificationProvider.verifyAccount.mockResolvedValue({
        verified: true,
        accountName: 'JOHN DOE',
        message: 'Account verified',
      });
      mockPrisma.beneficiary.update.mockResolvedValue({ ...mockBeneficiary, status: 'VERIFIED' });

      const result = await service.verify('user-1', 'ben-1');

      expect(mockPrisma.beneficiary.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'VERIFIED' }) }),
      );
      expect(result.status).toBe('VERIFIED');
    });

    it('sets status to VERIFICATION_FAILED when provider rejects', async () => {
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);
      mockVerificationProvider.verifyAccount.mockResolvedValue({
        verified: false,
        message: 'Account not found',
      });
      mockPrisma.beneficiary.update.mockResolvedValue({
        ...mockBeneficiary,
        status: 'VERIFICATION_FAILED',
      });

      const result = await service.verify('user-1', 'ben-1');

      expect(mockPrisma.beneficiary.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'VERIFICATION_FAILED' }) }),
      );
      expect(result.status).toBe('VERIFICATION_FAILED');
    });
  });

  describe('update', () => {
    it('throws NotFoundException when beneficiary not found', async () => {
      mockPrisma.beneficiary.findFirst.mockResolvedValue(null);
      await expect(service.update('user-1', 'ben-x', { name: 'New Name' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('updates only provided fields', async () => {
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);
      mockPrisma.beneficiary.update.mockResolvedValue({ ...mockBeneficiary, name: 'Jane Doe' });

      await service.update('user-1', 'ben-1', { name: 'Jane Doe' });

      expect(mockPrisma.beneficiary.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ name: 'Jane Doe' }) }),
      );
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when beneficiary not found', async () => {
      mockPrisma.beneficiary.findFirst.mockResolvedValue(null);
      await expect(service.remove('user-1', 'ben-x')).rejects.toThrow(NotFoundException);
    });

    it('deletes beneficiary and returns success message', async () => {
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);
      mockPrisma.beneficiary.delete.mockResolvedValue({});

      const result = await service.remove('user-1', 'ben-1');

      expect(mockPrisma.beneficiary.delete).toHaveBeenCalledWith({ where: { id: 'ben-1' } });
      expect(result.message).toBe('Beneficiary deleted successfully');
    });
  });
});
