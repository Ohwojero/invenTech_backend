import { Column, Entity } from 'typeorm';
import { AppBaseEntity } from './base.entity';
import { ExpenseCategory } from '../enums/expense-category.enum';
import { PaymentMethod } from '../enums/payment-method.enum';

@Entity('expenses')
export class Expense extends AppBaseEntity {
  @Column({ type: 'uuid' })
  storeId!: string;

  @Column({ type: 'uuid', nullable: true })
  branchId?: string;

  @Column({ type: 'uuid' })
  createdByUserId!: string;

  @Column({ type: 'enum', enum: ExpenseCategory })
  category!: ExpenseCategory;

  @Column('decimal', { precision: 14, scale: 2 })
  amount!: string;

  @Column()
  description!: string;

  @Column({ type: 'enum', enum: PaymentMethod })
  paymentMethod!: PaymentMethod;

  @Column({ type: 'date' })
  date!: string;
}
