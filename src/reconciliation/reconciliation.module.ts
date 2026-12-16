import { Module } from '@nestjs/common';
import { ReconciliationService } from './reconciliation.service';
import { ReconciliationController } from './reconciliation.controller';
import { DatabaseModule } from 'src/database/database.module';
import { AuditModule } from 'src/audit/audit.module';

@Module({
  imports: [DatabaseModule, AuditModule],
  providers: [ReconciliationService],
  controllers: [ReconciliationController],
  exports: [ReconciliationService]
})
export class ReconciliationModule {}
