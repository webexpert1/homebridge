import {
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Cache } from '@nestjs/cache-manager';

import {
  BANK_PROVIDER,
  BankProvider,
} from './providers/bank.provider';
import { Bank } from './types/bank.types';

@Injectable()
export class BanksService {
  private readonly BANKS_CACHE_KEY = 'banks:nigeria';
  constructor(
    @Inject(BANK_PROVIDER)
    private readonly bankProvider: BankProvider,
    @Inject('CACHE_MANAGER')
    private readonly cacheManager: Cache,
  ) {}

  async findAll() {
    const cachedBanks =
    await this.cacheManager.get<Bank[]>(
      this.BANKS_CACHE_KEY,
    );
    
    if(cachedBanks) {
      return cachedBanks;
    }

    const banks = await this.bankProvider.getBanks();

    await this.cacheManager.set(
      this.BANKS_CACHE_KEY,
      banks,
      60 * 60 * 24,
    );
    return banks;
  }

  async findByCode(code: string) {
    const banks = await this.bankProvider.getBanks();
  
    const bank = banks.find(
      (bank) => bank.code === code,
    );

    if (!bank) {
      throw new NotFoundException(
        `Bank with code ${code} not found`,
      );
    }

    return bank;
  }
}