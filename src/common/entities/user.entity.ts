import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { AccountType } from '../enums/account-type.enum';
import { UserRole } from '../enums/user-role.enum';
import { AppBaseEntity } from './base.entity';
import { Branch } from './branch.entity';
import { RefreshToken } from './refresh-token.entity';
import { Store } from './store.entity';

@Entity('users')
export class User extends AppBaseEntity {
  @Column({ unique: true })
  email!: string;

  @Column()
  name!: string;

  @Column()
  passwordHash!: string;

  @Column({ type: 'enum', enum: UserRole })
  role!: UserRole;

  @Column({ type: 'enum', enum: AccountType })
  accountType!: AccountType;

  @Column({ type: 'uuid' })
  storeId!: string;

  @Column({ type: 'uuid', nullable: true })
  branchId?: string;

  @Column({ default: true })
  isActive!: boolean;

  @ManyToOne(() => Store, (store: Store) => store.users, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'storeId' })
  store!: Store;

  @ManyToOne(() => Branch, (branch: Branch) => branch.users, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'branchId' })
  branch?: Branch;

  @OneToMany(() => RefreshToken, (token: RefreshToken) => token.user)
  refreshTokens!: RefreshToken[];
}
