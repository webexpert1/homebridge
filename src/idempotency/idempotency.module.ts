import { Module } from '@nestjs/common';
import { IdempotencyService } from './idempotency.service';
import { DatabaseModule } from 'src/database/database.module';

@Module({
  imports: [DatabaseModule],
  providers: [IdempotencyService],
  exports: [IdempotencyService]
})
export class IdempotencyModule {}
