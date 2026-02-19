import { Column, Entity } from 'typeorm';
import { AppBaseEntity } from './base.entity';

@Entity('accessories')
export class Accessory extends AppBaseEntity {
  @Column({ type: 'uuid' })
  storeId!: string;

  @Column({ type: 'uuid', nullable: true })
  branchId?: string;

  @Column()
  name!: string;

  @Column()
  category!: string;

  @Column({ nullable: true })
  sku?: string;

  @Column('decimal', { precision: 14, scale: 2 })
  costPrice!: string;

  @Column('decimal', { precision: 14, scale: 2 })
  sellingPrice!: string;

  @Column('int', { default: 0 })
  quantity!: number;
}
