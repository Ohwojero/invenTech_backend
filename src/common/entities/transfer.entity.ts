import { Column, Entity } from 'typeorm';
import { TransferStatus } from '../enums/transfer-status.enum';
import { AppBaseEntity } from './base.entity';

export interface TransferItem {
  itemType: 'phone' | 'accessory';
  itemId: string;
  itemName: string;
  quantity: number;
}

@Entity('transfers')
export class Transfer extends AppBaseEntity {
  @Column({ type: 'uuid' })
  storeId!: string;

  @Column({ type: 'uuid' })
  fromBranchId!: string;

  @Column({ type: 'uuid' })
  toBranchId!: string;

  @Column({ type: 'uuid' })
  requestedByUserId!: string;

  @Column({ type: 'uuid', nullable: true })
  approvedByUserId?: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  items!: TransferItem[];

  @Column({ type: 'enum', enum: TransferStatus, default: TransferStatus.PENDING })
  status!: TransferStatus;

  @Column({ nullable: true })
  notes?: string;

  @Column({ type: 'timestamp', nullable: true })
  approvedAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  rejectedAt?: Date;
}
