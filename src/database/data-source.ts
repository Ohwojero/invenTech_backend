import * as dotenv from 'dotenv';
import { resolve } from 'path';
import { DataSource } from 'typeorm';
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

dotenv.config({
  path: resolve(__dirname, '..', '..', '.env'),
});

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'inventech',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: [Store, Branch, User, RefreshToken, Sale, SaleItem, Expense, Phone, Accessory, Repair, Transfer],
  migrations: ['src/database/migrations/*.ts'],
});

export default dataSource;
