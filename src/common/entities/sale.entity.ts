import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { PaymentMethod } from '../enums/payment-method.enum';
import { SaleStatus } from '../enums/sale-status.enum';
import { AppBaseEntity } from './base.entity';
import { SaleItem } from './sale-item.entity';

@Entity('sales')
export class Sale extends AppBaseEntity {
  @Column({ unique: true })
  saleNumber!: string;

  @Column({ type: 'uuid' })
  storeId!: string;

  @Column({ type: 'uuid', nullable: true })
  branchId?: string;

  @Column({ type: 'uuid' })
  createdByUserId!: string;

  @Column({ type: 'uuid', nullable: true })
  managerId?: string;

  @Column({ type: 'uuid', nullable: true })
  salesStaffId?: string;

  @Column({ nullable: true })
  customerName?: string;

  @Column({ nullable: true })
  customerPhone?: string;

  @Column('decimal', { precision: 14, scale: 2, default: 0 })
  subtotal!: string;

  @Column('decimal', { precision: 14, scale: 2, default: 0 })
  tax!: string;

  @Column('decimal', { precision: 14, scale: 2, default: 0 })
  total!: string;

  @Column({ type: 'enum', enum: PaymentMethod })
  paymentMethod!: PaymentMethod;

  @Column({ type: 'enum', enum: SaleStatus, default: SaleStatus.COMPLETED })
  status!: SaleStatus;

  @OneToMany(() => SaleItem, (item: SaleItem) => item.sale, { cascade: true })
  items!: SaleItem[];
}
