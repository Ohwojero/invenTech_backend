import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import dataSource from '../data-source';
import { Store } from '../../common/entities/store.entity';
import { User } from '../../common/entities/user.entity';
import { AccountType } from '../../common/enums/account-type.enum';
import { UserRole } from '../../common/enums/user-role.enum';

async function seedPlatformOwner() {
  await dataSource.initialize();

  const storeRepository = dataSource.getRepository(Store);
  const userRepository = dataSource.getRepository(User);

  const email = process.env.SEED_OWNER_EMAIL || 'owner@inventech.com';
  const password = process.env.SEED_OWNER_PASSWORD || 'owner123';
  const name = process.env.SEED_OWNER_NAME || 'Platform Owner';

  const existingUser = await userRepository.findOne({ where: { email } });
  if (existingUser) {
    console.log(`Seed skipped: platform owner already exists (${email})`);
    await dataSource.destroy();
    return;
  }

  // Create a special store for platform owner
  const store = storeRepository.create({
    name: 'InvenTech Platform',
    accountType: AccountType.ORGANISATION,
    isActive: true,
  });
  const savedStore = await storeRepository.save(store);

  const passwordHash = await bcrypt.hash(password, 10);
  const owner = userRepository.create({
    email,
    name,
    passwordHash,
    role: UserRole.PLATFORM_OWNER,
    accountType: AccountType.ORGANISATION,
    storeId: savedStore.id,
    branchId: undefined,
    isActive: true,
  });

  await userRepository.save(owner);
  console.log(`✅ Platform Owner created successfully!`);
  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);
  console.log(`Store: ${savedStore.name}`);

  await dataSource.destroy();
}

seedPlatformOwner().catch(async (error) => {
  console.error('❌ Seed failed', error);
  if (dataSource.isInitialized) {
    await dataSource.destroy();
  }
  process.exit(1);
});
