import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Accessory } from '../common/entities/accessory.entity';
import { Expense } from '../common/entities/expense.entity';
import { Phone } from '../common/entities/phone.entity';
import { Sale } from '../common/entities/sale.entity';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([Sale, Expense, Phone, Accessory])],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
