import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { Branch } from '../common/entities/branch.entity';
import { Store } from '../common/entities/store.entity';
import { User } from '../common/entities/user.entity';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

@Injectable()
export class BranchesService {
  constructor(
    @InjectRepository(Branch)
    private readonly branchesRepository: Repository<Branch>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Store)
    private readonly storesRepository: Repository<Store>,
  ) {}

  async create(currentUser: JwtPayload, dto: CreateBranchDto) {
    const storeId =
      currentUser.role === UserRole.PLATFORM_OWNER ? (dto.storeId ?? currentUser.storeId) : currentUser.storeId;
    await this.ensureStoreExists(storeId);
    const entity = this.branchesRepository.create({
      name: dto.name,
      city: dto.city,
      address: dto.address,
      storeId,
    });
    return this.branchesRepository.save(entity);
  }

  async findAll(currentUser: JwtPayload) {
    const qb = this.branchesRepository
      .createQueryBuilder('branch')
      .orderBy('branch.createdAt', 'DESC');

    if (currentUser.role !== UserRole.PLATFORM_OWNER) {
      qb.where('branch.storeId = :storeId', { storeId: currentUser.storeId });
    }
    return qb.getMany();
  }

  async findOne(currentUser: JwtPayload, id: string) {
    const branch = await this.branchesRepository.findOne({ where: { id } });
    if (!branch) throw new NotFoundException('Branch not found');
    if (currentUser.role !== UserRole.PLATFORM_OWNER && branch.storeId !== currentUser.storeId) {
      throw new NotFoundException('Branch not found');
    }
    return branch;
  }

  async update(currentUser: JwtPayload, id: string, dto: UpdateBranchDto) {
    const branch = await this.findOne(currentUser, id);
    if (dto.name !== undefined) branch.name = dto.name;
    if (dto.city !== undefined) branch.city = dto.city;
    if (dto.address !== undefined) branch.address = dto.address;
    if (dto.storeId !== undefined && currentUser.role === UserRole.PLATFORM_OWNER) {
      await this.ensureStoreExists(dto.storeId);
      branch.storeId = dto.storeId;
    }
    return this.branchesRepository.save(branch);
  }

  async remove(currentUser: JwtPayload, id: string) {
    const branch = await this.findOne(currentUser, id);
    const usersInBranch = await this.usersRepository.count({ where: { branchId: branch.id } });
    if (usersInBranch > 0) {
      throw new ConflictException('Cannot delete branch with assigned users');
    }
    await this.branchesRepository.remove(branch);
    return { success: true };
  }

  private async ensureStoreExists(storeId: string) {
    const store = await this.storesRepository.findOne({ where: { id: storeId } });
    if (!store) throw new NotFoundException('Store not found');
  }
}
