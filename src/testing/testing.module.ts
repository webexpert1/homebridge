import { Module } from '@nestjs/common';
import { TestingController } from './testing.controller';
import { DatabaseModule } from 'src/database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [TestingController],
})
export class TestingModule {}
