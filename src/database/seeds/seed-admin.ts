import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import dataSource from '../data-source';
import { Store } from '../../common/entities/store.entity';
import { User } from '../../common/entities/user.entity';
import { AccountType } from '../../common/enums/account-type.enum';
import { UserRole } from '../../common/enums/user-role.enum';

async function seedAdmin() {
  await dataSource.initialize();

  const storeRepository = dataSource.getRepository(Store);
  const userRepository = dataSource.getRepository(User);

  const email = process.env.SEED_ADMIN_EMAIL || 'admin@inventech.local';
  const password = process.env.SEED_ADMIN_PASSWORD || 'admin12345';
  const name = process.env.SEED_ADMIN_NAME || 'InvenTech Admin';
  const storeName = process.env.SEED_STORE_NAME || 'Default Store';

  const existingUser = await userRepository.findOne({ where: { email } });
  if (existingUser) {
    console.log(`Seed skipped: user already exists (${email})`);
    await dataSource.destroy();
    return;
  }

  const store = storeRepository.create({
    name: storeName,
    accountType: AccountType.ORGANISATION,
    isActive: true,
  });
  const savedStore = await storeRepository.save(store);

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = userRepository.create({
    email,
    name,
    passwordHash,
    role: UserRole.SUPER_ADMIN,
    accountType: AccountType.ORGANISATION,
    storeId: savedStore.id,
    branchId: undefined,
    isActive: true,
  });

  await userRepository.save(admin);
  console.log(`Seed complete: ${email} / ${savedStore.name}`);

  await dataSource.destroy();
}

seedAdmin().catch(async (error) => {
  console.error('Seed failed', error);
  if (dataSource.isInitialized) {
    await dataSource.destroy();
  }
  process.exit(1);
});
