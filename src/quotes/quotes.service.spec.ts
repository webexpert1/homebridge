import { BadRequestException } from '@nestjs/common';

import { EXCHANGE_RATE_PROVIDER } from './providers/exchange-rate.provider';
import { QuotesService } from './quotes.service';

const mockPrisma = {
  quote: { create: jest.fn() },
};

const mockExchangeRateProvider = {
  getRate: jest.fn(),
};

function makeService(): QuotesService {
  const svc = new (QuotesService as any)(mockPrisma, mockExchangeRateProvider);
  return svc;
}

describe('QuotesService', () => {
  let service: QuotesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  describe('create', () => {
    it('creates a quote with correct destination amount and fee', async () => {
      mockExchangeRateProvider.getRate.mockResolvedValue('1800.00');
      mockPrisma.quote.create.mockImplementation(({ data }) => Promise.resolve(data));

      const result = await service.create('user-1', {
        sourceCurrency: 'gbp',
        destinationCurrency: 'ngn',
        sourceAmount: '100.00',
      });

      // 100 * 1800 = 180000.00
      expect(result.destinationAmount).toBe('180000.00');
      // GBP fee = 2.00, total = 102.00
      expect(result.feeAmount).toBe('2.00');
      expect(result.totalAmount).toBe('102.00');
      expect(result.sourceCurrency).toBe('GBP');
      expect(result.destinationCurrency).toBe('NGN');
      expect(result.status).toBe('ACTIVE');
    });

    it('normalises currency codes to uppercase', async () => {
      mockExchangeRateProvider.getRate.mockResolvedValue('1.10');
      mockPrisma.quote.create.mockImplementation(({ data }) => Promise.resolve(data));

      await service.create('user-1', {
        sourceCurrency: 'usd',
        destinationCurrency: 'eur',
        sourceAmount: '50.00',
      });

      expect(mockExchangeRateProvider.getRate).toHaveBeenCalledWith('USD', 'EUR');
    });

    it('throws BadRequestException for unsupported source currency', async () => {
      mockExchangeRateProvider.getRate.mockResolvedValue('1.00');

      await expect(
        service.create('user-1', {
          sourceCurrency: 'JPY',
          destinationCurrency: 'NGN',
          sourceAmount: '100.00',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('sets expiry ~10 minutes in the future', async () => {
      mockExchangeRateProvider.getRate.mockResolvedValue('1800.00');
      mockPrisma.quote.create.mockImplementation(({ data }) => Promise.resolve(data));

      const before = Date.now();
      const result = await service.create('user-1', {
        sourceCurrency: 'GBP',
        destinationCurrency: 'NGN',
        sourceAmount: '10.00',
      });
      const after = Date.now();

      const expiresMs = new Date(result.expiresAt).getTime();
      expect(expiresMs).toBeGreaterThanOrEqual(before + 9 * 60 * 1000);
      expect(expiresMs).toBeLessThanOrEqual(after + 11 * 60 * 1000);
    });
  });
});
