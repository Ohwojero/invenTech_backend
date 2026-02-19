import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from './base.entity';
import { Sale } from './sale.entity';

@Entity('sale_items')
export class SaleItem extends AppBaseEntity {
  @Column({ type: 'uuid' })
  saleId!: string;

  @Column({ type: 'uuid', nullable: true })
  phoneId?: string;

  @Column({ type: 'uuid', nullable: true })
  accessoryId?: string;

  @Column()
  itemName!: string;

  @Column('int')
  quantity!: number;

  @Column('decimal', { precision: 14, scale: 2 })
  unitPrice!: string;

  @Column('decimal', { precision: 14, scale: 2 })
  totalPrice!: string;

  @ManyToOne(() => Sale, (sale: Sale) => sale.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'saleId' })
  sale!: Sale;
}
