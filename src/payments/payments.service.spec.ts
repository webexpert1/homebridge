import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';

import { PaymentsService } from './payments.service';

const makeTransaction = (overrides = {}) => ({
  id: 'txn-1',
  userId: 'user-1',
  type: 'TRANSFER',
  status: 'PAYMENT_PENDING',
  sourceAmount: new Decimal('100.00'),
  sourceCurrency: 'GBP',
  payment: null,
  ...overrides,
});

const makePayment = (overrides = {}) => ({
  id: 'pay-1',
  transactionId: 'txn-1',
  reference: 'pay-ref',
  status: 'PENDING',
  amount: new Decimal('100.00'),
  currency: 'GBP',
  authorizationUrl: null,
  transaction: makeTransaction(),
  ...overrides,
});

const mockPrisma = {
  transaction: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  payment: { findFirst: jest.fn(), findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
  user: { findUnique: jest.fn() },
  $transaction: jest.fn(),
};

const mockPaymentProvider = {
  initializePayment: jest.fn(),
  verifyPayment: jest.fn(),
};

const mockTransfersService = {
  initiatePayoutForTransaction: jest.fn(),
};

function makeService(): PaymentsService {
  const svc = new (PaymentsService as any)(mockPrisma, mockTransfersService, mockPaymentProvider);
  return svc;
}

describe('PaymentsService', () => {
  let service: PaymentsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  describe('initialize', () => {
    it('throws NotFoundException when transaction does not belong to user', async () => {
      mockPrisma.transaction.findFirst.mockResolvedValue(null);
      await expect(service.initialize('user-1', 'txn-x')).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException for non-TRANSFER transaction', async () => {
      mockPrisma.transaction.findFirst.mockResolvedValue(makeTransaction({ type: 'OTHER' }));
      await expect(service.initialize('user-1', 'txn-1')).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException when payment already succeeded', async () => {
      mockPrisma.transaction.findFirst.mockResolvedValue(
        makeTransaction({ payment: makePayment({ status: 'SUCCESS' }) }),
      );
      await expect(service.initialize('user-1', 'txn-1')).rejects.toThrow(ConflictException);
    });

    it('returns existing payment when authorizationUrl already set', async () => {
      const existingPayment = makePayment({ authorizationUrl: 'https://pay.example.com' });
      mockPrisma.transaction.findFirst.mockResolvedValue(
        makeTransaction({ payment: existingPayment }),
      );

      const result = await service.initialize('user-1', 'txn-1');

      expect(result).toEqual(existingPayment);
      expect(mockPaymentProvider.initializePayment).not.toHaveBeenCalled();
    });

    it('calls provider and returns payment details on success', async () => {
      mockPrisma.transaction.findFirst.mockResolvedValue(makeTransaction());
      mockPrisma.user.findUnique.mockResolvedValue({ email: 'test@example.com' });
      mockPrisma.payment.upsert.mockResolvedValue(makePayment());
      mockPaymentProvider.initializePayment.mockResolvedValue({
        authorizationUrl: 'https://pay.example.com',
        accessCode: 'acc-123',
        providerReference: 'prov-ref',
      });
      mockPrisma.payment.update.mockResolvedValue({
        ...makePayment(),
        authorizationUrl: 'https://pay.example.com',
        accessCode: 'acc-123',
      });

      const result = await service.initialize('user-1', 'txn-1');

      expect(mockPaymentProvider.initializePayment).toHaveBeenCalled();
      expect(result).toHaveProperty('authorizationUrl', 'https://pay.example.com');
    });
  });

  describe('processSuccessfulPayment', () => {
    it('is idempotent — returns early when payment already SUCCESS', async () => {
      const successPayment = makePayment({ status: 'SUCCESS' });
      mockPrisma.$transaction.mockImplementation((fn) =>
        fn({
          payment: { findUnique: jest.fn().mockResolvedValue(successPayment) },
          transaction: { update: jest.fn() },
        }),
      );

      const result = await service.processSuccessfulPayment('pay-1', {
        reference: 'pay-ref',
        amount: '100.00',
        currency: 'GBP',
        status: 'success',
      });

      expect(result.status).toBe('SUCCESS');
    });

    it('marks payment FAILED on amount mismatch', async () => {
      const payUpdate = jest.fn().mockResolvedValue({});
      mockPrisma.$transaction.mockImplementation((fn) =>
        fn({
          payment: {
            findUnique: jest.fn().mockResolvedValue(makePayment()),
            update: payUpdate,
          },
          transaction: { update: jest.fn() },
        }),
      );

      await expect(
        service.processSuccessfulPayment('pay-1', {
          reference: 'pay-ref',
          amount: '50.00', // wrong
          currency: 'GBP',
          status: 'success',
        }),
      ).rejects.toThrow(ConflictException);

      expect(payUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }),
      );
    });

    it('skips amount check for mock provider (amount = "0")', async () => {
      const payUpdate = jest.fn().mockResolvedValue(makePayment({ status: 'SUCCESS' }));
      mockPrisma.$transaction.mockImplementation((fn) =>
        fn({
          payment: {
            findUnique: jest.fn().mockResolvedValue(makePayment()),
            update: payUpdate,
          },
          transaction: { update: jest.fn().mockResolvedValue({}) },
        }),
      );

      const result = await service.processSuccessfulPayment('pay-1', {
        reference: 'pay-ref',
        amount: '0',
        currency: '',
        status: 'success',
      });

      expect(result.status).toBe('SUCCESS');
    });
  });

  describe('verify', () => {
    it('throws NotFoundException when payment not found', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue(null);
      await expect(service.verify('user-1', 'bad-ref')).rejects.toThrow(NotFoundException);
    });

    it('triggers payout after successful verification', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue(makePayment());
      mockPaymentProvider.verifyPayment.mockResolvedValue({
        reference: 'pay-ref',
        amount: '100.00',
        currency: 'GBP',
        status: 'success',
      });
      mockPrisma.$transaction.mockImplementation((fn) =>
        fn({
          payment: {
            findUnique: jest.fn().mockResolvedValue(makePayment()),
            update: jest.fn().mockResolvedValue(makePayment({ status: 'SUCCESS' })),
          },
          transaction: { update: jest.fn().mockResolvedValue({}) },
        }),
      );
      mockTransfersService.initiatePayoutForTransaction.mockResolvedValue({});

      await service.verify('user-1', 'pay-ref');

      expect(mockTransfersService.initiatePayoutForTransaction).toHaveBeenCalledWith('txn-1');
    });
  });

  describe('handleCallback', () => {
    it('returns early for non-successful status', async () => {
      const result = await service.handleCallback('ref', '123', 'cancelled');
      expect(result).toEqual({ message: 'Payment cancelled' });
      expect(mockPrisma.payment.findFirst).not.toHaveBeenCalled();
    });

    it('processes payment for successful callback', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue(makePayment());
      mockPaymentProvider.verifyPayment.mockResolvedValue({
        reference: 'pay-ref',
        amount: '100.00',
        currency: 'GBP',
        status: 'success',
      });
      mockPrisma.$transaction.mockImplementation((fn) =>
        fn({
          payment: {
            findUnique: jest.fn().mockResolvedValue(makePayment()),
            update: jest.fn().mockResolvedValue(makePayment({ status: 'SUCCESS' })),
          },
          transaction: { update: jest.fn().mockResolvedValue({}) },
        }),
      );
      mockTransfersService.initiatePayoutForTransaction.mockResolvedValue({});

      await service.handleCallback('pay-ref', '999', 'successful');

      expect(mockPaymentProvider.verifyPayment).toHaveBeenCalledWith('pay-ref', '999');
    });
  });
});
