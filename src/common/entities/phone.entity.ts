import { Column, Entity } from 'typeorm';
import { AppBaseEntity } from './base.entity';

@Entity('phones')
export class Phone extends AppBaseEntity {
  @Column({ type: 'uuid' })
  storeId!: string;

  @Column({ type: 'uuid', nullable: true })
  branchId?: string;

  @Column()
  name!: string;

  @Column()
  brand!: string;

  @Column()
  model!: string;

  @Column({ nullable: true })
  color?: string;

  @Column({ nullable: true })
  imei?: string;

  @Column('decimal', { precision: 14, scale: 2 })
  costPrice!: string;

  @Column('decimal', { precision: 14, scale: 2 })
  sellingPrice!: string;

  @Column('int', { default: 0 })
  quantity!: number;
}
