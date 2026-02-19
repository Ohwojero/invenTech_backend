import { Column, Entity, OneToMany } from 'typeorm';
import { AccountType } from '../enums/account-type.enum';
import { AppBaseEntity } from './base.entity';
import { Branch } from './branch.entity';
import { User } from './user.entity';

@Entity('stores')
export class Store extends AppBaseEntity {
  @Column()
  name!: string;

  @Column({ type: 'enum', enum: AccountType })
  accountType!: AccountType;

  @Column({ default: true })
  isActive!: boolean;

  @OneToMany(() => Branch, (branch: Branch) => branch.store)
  branches!: Branch[];

  @OneToMany(() => User, (user: User) => user.store)
  users!: User[];
}
