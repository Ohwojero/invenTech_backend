import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { Accessory } from '../common/entities/accessory.entity';
import { Branch } from '../common/entities/branch.entity';
import { Phone } from '../common/entities/phone.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateAccessoryDto } from './dto/create-accessory.dto';
import { CreatePhoneDto } from './dto/create-phone.dto';

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Phone)
    private readonly phonesRepository: Repository<Phone>,
    @InjectRepository(Accessory)
    private readonly accessoriesRepository: Repository<Accessory>,
    @InjectRepository(Branch)
    private readonly branchesRepository: Repository<Branch>,
  ) {}

  async createPhone(currentUser: JwtPayload, dto: CreatePhoneDto) {
    const branchId = await this.resolveBranchId(currentUser, dto.branchId);
    const entity = this.phonesRepository.create({
      storeId: currentUser.storeId,
      branchId,
      name: dto.name,
      brand: dto.brand,
      model: dto.model,
      color: dto.color,
      imei: dto.imei,
      costPrice: dto.costPrice.toFixed(2),
      sellingPrice: dto.sellingPrice.toFixed(2),
      quantity: dto.quantity,
    });
    return this.phonesRepository.save(entity);
  }

  async listPhones(currentUser: JwtPayload) {
    const qb = this.phonesRepository
      .createQueryBuilder('phone')
      .where('phone.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('phone.createdAt', 'DESC');

    if ((currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) && currentUser.branchId) {
      qb.andWhere('phone.branchId = :branchId', { branchId: currentUser.branchId });
    }
    return qb.getMany();
  }

  async createAccessory(currentUser: JwtPayload, dto: CreateAccessoryDto) {
    const branchId = await this.resolveBranchId(currentUser, dto.branchId);
    const entity = this.accessoriesRepository.create({
      storeId: currentUser.storeId,
      branchId,
      name: dto.name,
      category: dto.category,
      sku: dto.sku,
      costPrice: dto.costPrice.toFixed(2),
      sellingPrice: dto.sellingPrice.toFixed(2),
      quantity: dto.quantity,
    });
    return this.accessoriesRepository.save(entity);
  }

  async listAccessories(currentUser: JwtPayload) {
    const qb = this.accessoriesRepository
      .createQueryBuilder('accessory')
      .where('accessory.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('accessory.createdAt', 'DESC');

    if ((currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) && currentUser.branchId) {
      qb.andWhere('accessory.branchId = :branchId', { branchId: currentUser.branchId });
    }
    return qb.getMany();
  }

  private async resolveBranchId(
    currentUser: JwtPayload,
    requestedBranchId?: string,
  ): Promise<string | undefined> {
    if (currentUser.accountType === AccountType.INDIVIDUAL) {
      return undefined;
    }

    if (currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) {
      if (!currentUser.branchId) {
        throw new BadRequestException('Branch is required for this user');
      }
      if (requestedBranchId && requestedBranchId !== currentUser.branchId) {
        throw new ForbiddenException('Cannot create inventory for another branch');
      }
      return currentUser.branchId;
    }

    const branchId = requestedBranchId ?? currentUser.branchId ?? undefined;
    if (!branchId) return undefined;

    const branch = await this.branchesRepository.findOne({
      where: { id: branchId, storeId: currentUser.storeId },
    });
    if (!branch) throw new NotFoundException('Branch not found');

    return branchId;
  }
}
