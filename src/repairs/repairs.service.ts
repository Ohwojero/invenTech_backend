import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { Branch } from '../common/entities/branch.entity';
import { Repair } from '../common/entities/repair.entity';
import { User } from '../common/entities/user.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { RepairStatus } from '../common/enums/repair-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateRepairDto } from './dto/create-repair.dto';
import { UpdateRepairDto } from './dto/update-repair.dto';

@Injectable()
export class RepairsService {
  constructor(
    @InjectRepository(Repair)
    private readonly repairsRepository: Repository<Repair>,
    @InjectRepository(Branch)
    private readonly branchesRepository: Repository<Branch>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async create(currentUser: JwtPayload, dto: CreateRepairDto) {
    const branchId = await this.resolveBranchId(currentUser, dto.branchId);
    const assignedTechnicianId = await this.resolveAssignedTechnicianId(
      currentUser,
      dto.assignedTechnicianId,
      branchId,
    );

    const repair = this.repairsRepository.create({
      storeId: currentUser.storeId,
      branchId,
      createdByUserId: currentUser.sub,
      assignedTechnicianId,
      customerName: dto.customerName,
      customerPhone: dto.customerPhone,
      deviceModel: dto.deviceModel,
      imei: dto.imei,
      issue: dto.issue,
      diagnosis: dto.diagnosis,
      repairCost: dto.repairCost.toFixed(2),
      status: dto.status ?? RepairStatus.PENDING,
      dateReceived: dto.dateReceived,
      dateCompleted: dto.dateCompleted,
      dateCollected: dto.dateCollected,
    });

    return this.repairsRepository.save(repair);
  }

  async findAll(currentUser: JwtPayload) {
    const qb = this.repairsRepository
      .createQueryBuilder('repair')
      .where('repair.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('repair.createdAt', 'DESC');

    if (currentUser.role === UserRole.BRANCH_MANAGER && currentUser.branchId) {
      qb.andWhere('repair.branchId = :branchId', { branchId: currentUser.branchId });
    }

    if (currentUser.role === UserRole.TECHNICIAN) {
      const conditions: string[] = ['repair.createdByUserId = :userId'];
      const params: Record<string, string> = { userId: currentUser.sub };
      if (currentUser.branchId) {
        conditions.push('repair.branchId = :branchId');
        params.branchId = currentUser.branchId;
      }
      conditions.push('repair.assignedTechnicianId = :assignedId');
      params.assignedId = currentUser.sub;
      qb.andWhere(`(${conditions.join(' OR ')})`, params);
    }

    return qb.getMany();
  }

  async findOne(currentUser: JwtPayload, id: string) {
    const repair = await this.repairsRepository.findOne({ where: { id } });
    if (!repair || repair.storeId !== currentUser.storeId) {
      throw new NotFoundException('Repair not found');
    }

    if (
      currentUser.role === UserRole.BRANCH_MANAGER &&
      currentUser.branchId &&
      repair.branchId !== currentUser.branchId
    ) {
      throw new NotFoundException('Repair not found');
    }

    if (currentUser.role === UserRole.TECHNICIAN) {
      const ownRepair =
        repair.createdByUserId === currentUser.sub ||
        repair.assignedTechnicianId === currentUser.sub ||
        (currentUser.branchId && repair.branchId === currentUser.branchId);
      if (!ownRepair) throw new NotFoundException('Repair not found');
    }

    return repair;
  }

  async update(currentUser: JwtPayload, id: string, dto: UpdateRepairDto) {
    const repair = await this.findOne(currentUser, id);

    if (dto.branchId !== undefined) {
      repair.branchId = await this.resolveBranchId(currentUser, dto.branchId);
    }

    if (dto.assignedTechnicianId !== undefined) {
      repair.assignedTechnicianId = await this.resolveAssignedTechnicianId(
        currentUser,
        dto.assignedTechnicianId,
        repair.branchId,
      );
    }

    if (dto.customerName !== undefined) repair.customerName = dto.customerName;
    if (dto.customerPhone !== undefined) repair.customerPhone = dto.customerPhone;
    if (dto.deviceModel !== undefined) repair.deviceModel = dto.deviceModel;
    if (dto.imei !== undefined) repair.imei = dto.imei;
    if (dto.issue !== undefined) repair.issue = dto.issue;
    if (dto.diagnosis !== undefined) repair.diagnosis = dto.diagnosis;
    if (dto.repairCost !== undefined) repair.repairCost = dto.repairCost.toFixed(2);
    if (dto.status !== undefined) repair.status = dto.status;
    if (dto.dateReceived !== undefined) repair.dateReceived = dto.dateReceived;
    if (dto.dateCompleted !== undefined) repair.dateCompleted = dto.dateCompleted;
    if (dto.dateCollected !== undefined) repair.dateCollected = dto.dateCollected;

    return this.repairsRepository.save(repair);
  }

  async remove(currentUser: JwtPayload, id: string) {
    const repair = await this.findOne(currentUser, id);
    await this.repairsRepository.remove(repair);
  }

  private async resolveBranchId(currentUser: JwtPayload, requestedBranchId?: string): Promise<string | undefined> {
    if (currentUser.accountType === AccountType.INDIVIDUAL) return undefined;

    if (currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.TECHNICIAN) {
      if (!currentUser.branchId) {
        throw new BadRequestException('Branch is required for this user');
      }
      if (requestedBranchId && requestedBranchId !== currentUser.branchId) {
        throw new ForbiddenException('Cannot use another branch');
      }
      return currentUser.branchId;
    }

    const branchId = requestedBranchId ?? currentUser.branchId ?? undefined;
    if (!branchId) return undefined;

    await this.ensureBranchInStore(currentUser.storeId, branchId);
    return branchId;
  }

  private async resolveAssignedTechnicianId(
    currentUser: JwtPayload,
    assignedTechnicianId?: string,
    branchId?: string,
  ): Promise<string | undefined> {
    if (!assignedTechnicianId) return undefined;

    const technician = await this.usersRepository.findOne({ where: { id: assignedTechnicianId } });
    if (!technician || technician.storeId !== currentUser.storeId) {
      throw new NotFoundException('Assigned technician not found');
    }
    if (technician.role !== UserRole.TECHNICIAN) {
      throw new BadRequestException('Assigned user must be a technician');
    }
    if (branchId && technician.branchId && technician.branchId !== branchId) {
      throw new BadRequestException('Assigned technician must belong to the same branch');
    }

    return technician.id;
  }

  private async ensureBranchInStore(storeId: string, branchId: string) {
    const branch = await this.branchesRepository.findOne({ where: { id: branchId, storeId } });
    if (!branch) throw new NotFoundException('Branch not found');
  }
}
