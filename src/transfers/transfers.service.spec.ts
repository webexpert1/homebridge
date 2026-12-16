import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';

import { TransfersService } from './transfers.service';

const mockQuote = {
  id: 'quote-1',
  userId: 'user-1',
  status: 'ACTIVE',
  expiresAt: new Date(Date.now() + 60_000),
  sourceCurrency: 'GBP',
  destinationCurrency: 'NGN',
  sourceAmount: '100.00',
  destinationAmount: '180000.00',
  totalAmount: '102.00',
  exchangeRate: '1800.00',
  feeAmount: '2.00',
  feeCurrency: 'GBP',
};

const mockBeneficiary = {
  id: 'ben-1',
  userId: 'user-1',
  name: 'John Doe',
  accountNumber: '0123456789',
  bankCode: '058',
  status: 'VERIFIED',
  providerRecipientCode: null,
};

const mockTransaction = {
  id: 'txn-1',
  reference: 'trx-abc',
  status: 'TRANSFER_PENDING',
  destinationAmount: new Decimal('180000.00'),
  destinationCurrency: 'NGN',
  transfer: {
    id: 'trf-1',
    reference: 'trf-abc',
    status: 'PENDING',
    amount: new Decimal('180000.00'),
    currency: 'NGN',
    initiatedAt: null,
  },
  beneficiary: mockBeneficiary,
};

const mockPrisma = {
  quote: { findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  beneficiary: { findFirst: jest.fn(), update: jest.fn() },
  transaction: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  transfer: { create: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
  $transaction: jest.fn(),
};

const mockTransferProvider = {
  createRecipient: jest.fn(),
  initiateTransfer: jest.fn(),
};

function makeService(): TransfersService {
  return new (TransfersService as any)(mockPrisma, mockTransferProvider);
}

describe('TransfersService', () => {
  let service: TransfersService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  describe('create', () => {
    it('throws NotFoundException when quote not found', async () => {
      mockPrisma.quote.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', { quoteId: 'q-x', beneficiaryId: 'b-1' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when beneficiary not found', async () => {
      mockPrisma.quote.findFirst.mockResolvedValue(mockQuote);
      mockPrisma.beneficiary.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', { quoteId: 'quote-1', beneficiaryId: 'b-x' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException when quote is not ACTIVE', async () => {
      mockPrisma.quote.findFirst.mockResolvedValue({ ...mockQuote, status: 'USED' });
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);

      await expect(
        service.create('user-1', { quoteId: 'quote-1', beneficiaryId: 'ben-1' }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException when quote is expired', async () => {
      mockPrisma.quote.findFirst.mockResolvedValue({
        ...mockQuote,
        expiresAt: new Date(Date.now() - 1000),
      });
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);
      mockPrisma.quote.update.mockResolvedValue({});

      await expect(
        service.create('user-1', { quoteId: 'quote-1', beneficiaryId: 'ben-1' }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException when beneficiary is not verified', async () => {
      mockPrisma.quote.findFirst.mockResolvedValue(mockQuote);
      mockPrisma.beneficiary.findFirst.mockResolvedValue({ ...mockBeneficiary, status: 'UNVERIFIED' });

      await expect(
        service.create('user-1', { quoteId: 'quote-1', beneficiaryId: 'ben-1' }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates transaction and transfer atomically', async () => {
      mockPrisma.quote.findFirst.mockResolvedValue(mockQuote);
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);

      const createdTransaction = {
        id: 'txn-1',
        reference: 'trx-abc',
        status: 'PAYMENT_PENDING',
        sourceAmount: '100.00',
        sourceCurrency: 'GBP',
        destinationAmount: '180000.00',
        destinationCurrency: 'NGN',
        feeAmount: '2.00',
      };

      mockPrisma.$transaction.mockImplementation((fn) =>
        fn({
          quote: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
          transaction: { create: jest.fn().mockResolvedValue(createdTransaction) },
          transfer: { create: jest.fn().mockResolvedValue({ id: 'trf-1', reference: 'trf-abc' }) },
        }),
      );

      const result = await service.create('user-1', { quoteId: 'quote-1', beneficiaryId: 'ben-1' });

      expect(result).toHaveProperty('transactionId');
      expect(result).toHaveProperty('status', 'PAYMENT_PENDING');
    });

    it('throws ConflictException when quote is consumed by a concurrent request', async () => {
      mockPrisma.quote.findFirst.mockResolvedValue(mockQuote);
      mockPrisma.beneficiary.findFirst.mockResolvedValue(mockBeneficiary);

      mockPrisma.$transaction.mockImplementation((fn) =>
        fn({
          quote: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
          transaction: { create: jest.fn() },
          transfer: { create: jest.fn() },
        }),
      );

      await expect(
        service.create('user-1', { quoteId: 'quote-1', beneficiaryId: 'ben-1' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('initiatePayoutForTransaction', () => {
    it('throws NotFoundException when transaction not found', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue(null);
      await expect(service.initiatePayoutForTransaction('txn-x')).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when transfer not found', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue({ ...mockTransaction, transfer: null });
      await expect(service.initiatePayoutForTransaction('txn-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException when transaction is not TRANSFER_PENDING', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue({ ...mockTransaction, status: 'COMPLETED' });
      await expect(service.initiatePayoutForTransaction('txn-1')).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException when transfer is not PENDING', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue({
        ...mockTransaction,
        transfer: { ...mockTransaction.transfer, status: 'PROCESSING' },
      });
      await expect(service.initiatePayoutForTransaction('txn-1')).rejects.toThrow(ConflictException);
    });

    it('creates recipient when providerRecipientCode is missing, then initiates transfer', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue(mockTransaction);
      mockTransferProvider.createRecipient.mockResolvedValue({ recipientCode: 'RCP_abc' });
      mockPrisma.beneficiary.update.mockResolvedValue({});
      mockTransferProvider.initiateTransfer.mockResolvedValue({
        providerReference: 'prov-ref',
        status: 'PENDING',
      });

      await service.initiatePayoutForTransaction('txn-1');

      expect(mockTransferProvider.createRecipient).toHaveBeenCalledWith(
        expect.objectContaining({ accountNumber: '0123456789', bankCode: '058' }),
      );
      expect(mockTransferProvider.initiateTransfer).toHaveBeenCalledWith(
        expect.objectContaining({ recipientCode: 'RCP_abc' }),
      );
    });

    it('skips createRecipient when providerRecipientCode already exists', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue({
        ...mockTransaction,
        beneficiary: { ...mockBeneficiary, providerRecipientCode: 'RCP_existing' },
      });
      mockTransferProvider.initiateTransfer.mockResolvedValue({
        providerReference: 'prov-ref',
        status: 'PENDING',
      });

      await service.initiatePayoutForTransaction('txn-1');

      expect(mockTransferProvider.createRecipient).not.toHaveBeenCalled();
      expect(mockTransferProvider.initiateTransfer).toHaveBeenCalledWith(
        expect.objectContaining({ recipientCode: 'RCP_existing' }),
      );
    });
  });

  describe('findOne', () => {
    it('throws NotFoundException when transfer not found', async () => {
      mockPrisma.transfer.findFirst.mockResolvedValue(null);
      await expect(service.findOne('user-1', 'trf-x')).rejects.toThrow(NotFoundException);
    });

    it('returns transfer when found', async () => {
      const transfer = { id: 'trf-1', beneficiary: mockBeneficiary, transaction: mockTransaction };
      mockPrisma.transfer.findFirst.mockResolvedValue(transfer);

      const result = await service.findOne('user-1', 'trf-1');
      expect(result).toEqual(transfer);
    });
  });
});
