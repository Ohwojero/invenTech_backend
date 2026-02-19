import { Column, Entity, ManyToOne, OneToMany } from 'typeorm';
import { AppBaseEntity } from './base.entity';
import { Store } from './store.entity';
import { User } from './user.entity';

@Entity('branches')
export class Branch extends AppBaseEntity {
  @Column()
  name!: string;

  @Column({ nullable: true })
  city?: string;

  @Column({ nullable: true })
  address?: string;

  @Column({ type: 'uuid' })
  storeId!: string;

  @ManyToOne(() => Store, (store: Store) => store.branches, { onDelete: 'CASCADE' })
  store!: Store;

  @OneToMany(() => User, (user: User) => user.branch)
  users!: User[];
}
