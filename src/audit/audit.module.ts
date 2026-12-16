import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { DatabaseModule } from 'src/database/database.module';
import { AuditController } from './audit.controller';

@Module({
  imports: [DatabaseModule],
  providers: [AuditService],
  exports: [AuditService],
  controllers: [AuditController]
})
export class AuditModule {}
