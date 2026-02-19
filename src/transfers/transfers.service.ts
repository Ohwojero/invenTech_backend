import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { Accessory } from '../common/entities/accessory.entity';
import { Branch } from '../common/entities/branch.entity';
import { Phone } from '../common/entities/phone.entity';
import { Transfer } from '../common/entities/transfer.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { TransferStatus } from '../common/enums/transfer-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { UpdateTransferStatusDto } from './dto/update-transfer-status.dto';

@Injectable()
export class TransfersService {
  constructor(
    @InjectRepository(Transfer)
    private readonly transfersRepository: Repository<Transfer>,
    @InjectRepository(Branch)
    private readonly branchesRepository: Repository<Branch>,
  ) {}

  async create(currentUser: JwtPayload, dto: CreateTransferDto) {
    if (currentUser.accountType === AccountType.INDIVIDUAL) {
      throw new BadRequestException('Transfers are not available for individual accounts');
    }
    if (!dto.items?.length) {
      throw new BadRequestException('At least one transfer item is required');
    }

    return this.transfersRepository.manager.transaction(async (manager) => {
      const transfersRepository = manager.getRepository(Transfer);
      const phonesRepository = manager.getRepository(Phone);
      const accessoriesRepository = manager.getRepository(Accessory);

      const fromBranchId = await this.resolveFromBranchId(currentUser, dto.fromBranchId);
      const toBranchId = dto.toBranchId;

      if (!toBranchId) throw new BadRequestException('Destination branch is required');
      if (fromBranchId === toBranchId) {
        throw new BadRequestException('Source and destination branches cannot be the same');
      }

      await this.ensureBranchInStore(currentUser.storeId, fromBranchId);
      await this.ensureBranchInStore(currentUser.storeId, toBranchId);

      const items: Transfer['items'] = [];
      for (const item of dto.items) {
        if (item.itemType === 'phone') {
          const phone = await phonesRepository.findOne({
            where: { id: item.itemId, storeId: currentUser.storeId, branchId: fromBranchId },
          });
          if (!phone) throw new NotFoundException('Phone not found in source branch');
          if (phone.quantity < item.quantity) {
            throw new BadRequestException(`Insufficient stock for ${phone.name}`);
          }
          items.push({
            itemType: 'phone',
            itemId: phone.id,
            itemName: phone.name,
            quantity: item.quantity,
          });
          continue;
        }

        const accessory = await accessoriesRepository.findOne({
          where: { id: item.itemId, storeId: currentUser.storeId, branchId: fromBranchId },
        });
        if (!accessory) throw new NotFoundException('Accessory not found in source branch');
        if (accessory.quantity < item.quantity) {
          throw new BadRequestException(`Insufficient stock for ${accessory.name}`);
        }
        items.push({
          itemType: 'accessory',
          itemId: accessory.id,
          itemName: accessory.name,
          quantity: item.quantity,
        });
      }

      const transfer = transfersRepository.create({
        storeId: currentUser.storeId,
        fromBranchId,
        toBranchId,
        requestedByUserId: currentUser.sub,
        items,
        status: TransferStatus.PENDING,
        notes: dto.notes,
      });
      return transfersRepository.save(transfer);
    });
  }

  async findAll(currentUser: JwtPayload) {
    const qb = this.transfersRepository
      .createQueryBuilder('transfer')
      .where('transfer.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('transfer.createdAt', 'DESC');

    if (currentUser.role === UserRole.BRANCH_MANAGER && currentUser.branchId) {
      qb.andWhere('(transfer.fromBranchId = :branchId OR transfer.toBranchId = :branchId)', {
        branchId: currentUser.branchId,
      });
    }

    return qb.getMany();
  }

  async findOne(currentUser: JwtPayload, id: string) {
    const transfer = await this.transfersRepository.findOne({ where: { id } });
    if (!transfer || transfer.storeId !== currentUser.storeId) {
      throw new NotFoundException('Transfer not found');
    }
    if (currentUser.role === UserRole.BRANCH_MANAGER && currentUser.branchId) {
      const visible =
        transfer.fromBranchId === currentUser.branchId || transfer.toBranchId === currentUser.branchId;
      if (!visible) throw new NotFoundException('Transfer not found');
    }
    return transfer;
  }

  async updateStatus(currentUser: JwtPayload, id: string, dto: UpdateTransferStatusDto) {
    return this.transfersRepository.manager.transaction(async (manager) => {
      const transfersRepository = manager.getRepository(Transfer);
      const phonesRepository = manager.getRepository(Phone);
      const accessoriesRepository = manager.getRepository(Accessory);

      const transfer = await this.findOne(currentUser, id);
      const previousStatus = transfer.status;
      const nextStatus = dto.status;

      if (previousStatus === TransferStatus.CANCELLED) {
        throw new BadRequestException('Cancelled transfer cannot be modified');
      }
      if (previousStatus === TransferStatus.REJECTED && nextStatus === TransferStatus.PENDING) {
        throw new BadRequestException('Rejected transfer cannot be moved back to pending');
      }
      if (previousStatus === TransferStatus.APPROVED && nextStatus !== TransferStatus.APPROVED) {
        throw new BadRequestException('Approved transfer cannot be reverted');
      }

      if (previousStatus === TransferStatus.PENDING && nextStatus === TransferStatus.APPROVED) {
        for (const item of transfer.items) {
          if (item.itemType === 'phone') {
            const source = await phonesRepository.findOne({
              where: { id: item.itemId, storeId: currentUser.storeId, branchId: transfer.fromBranchId },
            });
            if (!source || source.quantity < item.quantity) {
              throw new BadRequestException(`Insufficient stock to approve transfer for ${item.itemName}`);
            }
            source.quantity -= item.quantity;
            await phonesRepository.save(source);

            let destination = await phonesRepository.findOne({
              where: { storeId: currentUser.storeId, branchId: transfer.toBranchId, imei: source.imei },
            });
            if (!destination) {
              destination = phonesRepository.create({
                storeId: currentUser.storeId,
                branchId: transfer.toBranchId,
                name: source.name,
                brand: source.brand,
                model: source.model,
                color: source.color,
                imei: source.imei,
                costPrice: source.costPrice,
                sellingPrice: source.sellingPrice,
                quantity: 0,
              });
            }
            destination.quantity += item.quantity;
            await phonesRepository.save(destination);
            continue;
          }

          const source = await accessoriesRepository.findOne({
            where: { id: item.itemId, storeId: currentUser.storeId, branchId: transfer.fromBranchId },
          });
          if (!source || source.quantity < item.quantity) {
            throw new BadRequestException(`Insufficient stock to approve transfer for ${item.itemName}`);
          }
          source.quantity -= item.quantity;
          await accessoriesRepository.save(source);

          let destination = await accessoriesRepository.findOne({
            where: {
              storeId: currentUser.storeId,
              branchId: transfer.toBranchId,
              sku: source.sku ?? undefined,
              name: source.name,
            },
          });
          if (!destination) {
            destination = accessoriesRepository.create({
              storeId: currentUser.storeId,
              branchId: transfer.toBranchId,
              name: source.name,
              category: source.category,
              sku: source.sku,
              costPrice: source.costPrice,
              sellingPrice: source.sellingPrice,
              quantity: 0,
            });
          }
          destination.quantity += item.quantity;
          await accessoriesRepository.save(destination);
        }

        transfer.approvedByUserId = currentUser.sub;
        transfer.approvedAt = new Date();
      }

      if (previousStatus === TransferStatus.PENDING && nextStatus === TransferStatus.REJECTED) {
        transfer.approvedByUserId = currentUser.sub;
        transfer.rejectedAt = new Date();
      }

      transfer.status = nextStatus;
      if (dto.notes !== undefined) transfer.notes = dto.notes;
      return transfersRepository.save(transfer);
    });
  }

  private async resolveFromBranchId(currentUser: JwtPayload, requestedFromBranchId?: string): Promise<string> {
    if (currentUser.role === UserRole.BRANCH_MANAGER) {
      if (!currentUser.branchId) {
        throw new BadRequestException('Branch is required for branch manager');
      }
      if (requestedFromBranchId && requestedFromBranchId !== currentUser.branchId) {
        throw new ForbiddenException('Cannot transfer from another branch');
      }
      return currentUser.branchId;
    }

    const fromBranchId = requestedFromBranchId ?? currentUser.branchId ?? undefined;
    if (!fromBranchId) throw new BadRequestException('Source branch is required');
    return fromBranchId;
  }

  private async ensureBranchInStore(storeId: string, branchId: string) {
    const branch = await this.branchesRepository.findOne({ where: { id: branchId, storeId } });
    if (!branch) throw new NotFoundException('Branch not found');
  }
}
