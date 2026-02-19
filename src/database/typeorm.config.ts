import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Accessory } from '../common/entities/accessory.entity';
import { Branch } from '../common/entities/branch.entity';
import { Expense } from '../common/entities/expense.entity';
import { Phone } from '../common/entities/phone.entity';
import { RefreshToken } from '../common/entities/refresh-token.entity';
import { Repair } from '../common/entities/repair.entity';
import { SaleItem } from '../common/entities/sale-item.entity';
import { Sale } from '../common/entities/sale.entity';
import { Store } from '../common/entities/store.entity';
import { Transfer } from '../common/entities/transfer.entity';
import { User } from '../common/entities/user.entity';

export const getTypeOrmConfig = (config: ConfigService): TypeOrmModuleOptions => ({
  type: 'postgres',
  host: config.get<string>('db.host'),
  port: config.get<number>('db.port'),
  username: config.get<string>('db.username'),
  password: config.get<string>('db.password'),
  database: config.get<string>('db.name'),
  ssl: config.get<boolean>('db.ssl') ? { rejectUnauthorized: false } : false,
  entities: [Store, Branch, User, RefreshToken, Sale, SaleItem, Expense, Phone, Accessory, Repair, Transfer],
  synchronize: false,
});
