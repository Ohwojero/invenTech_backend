import { Column, Entity } from 'typeorm';
import { RepairStatus } from '../enums/repair-status.enum';
import { AppBaseEntity } from './base.entity';

@Entity('repairs')
export class Repair extends AppBaseEntity {
  @Column({ type: 'uuid' })
  storeId!: string;

  @Column({ type: 'uuid', nullable: true })
  branchId?: string;

  @Column({ type: 'uuid' })
  createdByUserId!: string;

  @Column({ type: 'uuid', nullable: true })
  assignedTechnicianId?: string;

  @Column()
  customerName!: string;

  @Column()
  customerPhone!: string;

  @Column()
  deviceModel!: string;

  @Column({ nullable: true })
  imei?: string;

  @Column({ type: 'text' })
  issue!: string;

  @Column({ type: 'text', nullable: true })
  diagnosis?: string;

  @Column('decimal', { precision: 14, scale: 2, default: 0 })
  repairCost!: string;

  @Column({ type: 'enum', enum: RepairStatus, default: RepairStatus.PENDING })
  status!: RepairStatus;

  @Column({ type: 'date' })
  dateReceived!: string;

  @Column({ type: 'date', nullable: true })
  dateCompleted?: string;

  @Column({ type: 'date', nullable: true })
  dateCollected?: string;
}
