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
import { SaleItem } from '../common/entities/sale-item.entity';
import { Sale } from '../common/entities/sale.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { SaleStatus } from '../common/enums/sale-status.enum';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleStatusDto } from './dto/update-sale-status.dto';

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
    @InjectRepository(SaleItem)
    private readonly saleItemsRepository: Repository<SaleItem>,
  ) {}

  async create(currentUser: JwtPayload, dto: CreateSaleDto) {
    return this.salesRepository.manager.transaction(async (manager) => {
      const salesRepository = manager.getRepository(Sale);
      const saleItemsRepository = manager.getRepository(SaleItem);
      const phonesRepository = manager.getRepository(Phone);
      const accessoriesRepository = manager.getRepository(Accessory);
      const branchesRepository = manager.getRepository(Branch);

      const branchId = this.resolveSaleBranchId(currentUser, dto.branchId);
      if (branchId) {
        await this.ensureBranchInStore(branchesRepository, currentUser.storeId, branchId);
      }

      const subtotal = dto.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const tax = Number((subtotal * 0.075).toFixed(2));
      const total = subtotal + tax;

      const sale = salesRepository.create({
        saleNumber: this.generateSaleNumber(),
        storeId: currentUser.storeId,
        branchId,
        createdByUserId: currentUser.sub,
        customerName: dto.customerName,
        customerPhone: dto.customerPhone,
        subtotal: subtotal.toFixed(2),
        tax: tax.toFixed(2),
        total: total.toFixed(2),
        paymentMethod: dto.paymentMethod,
        status: dto.status ?? SaleStatus.COMPLETED,
      });

      const items = [];
      for (const item of dto.items) {
        if (item.phoneId && item.accessoryId) {
          throw new BadRequestException('Sale item must reference either phoneId or accessoryId');
        }

        if (item.phoneId) {
          const phone = await phonesRepository.findOne({
            where: { id: item.phoneId, storeId: currentUser.storeId },
          });
          if (!phone) throw new NotFoundException('Phone not found');
          if (branchId && phone.branchId && phone.branchId !== branchId) {
            throw new ForbiddenException('Phone not available for this branch');
          }
          if (phone.quantity < item.quantity) {
            throw new BadRequestException('Insufficient phone stock');
          }
          phone.quantity -= item.quantity;
          await phonesRepository.save(phone);
        }

        if (item.accessoryId) {
          const accessory = await accessoriesRepository.findOne({
            where: { id: item.accessoryId, storeId: currentUser.storeId },
          });
          if (!accessory) throw new NotFoundException('Accessory not found');
          if (branchId && accessory.branchId && accessory.branchId !== branchId) {
            throw new ForbiddenException('Accessory not available for this branch');
          }
          if (accessory.quantity < item.quantity) {
            throw new BadRequestException('Insufficient accessory stock');
          }
          accessory.quantity -= item.quantity;
          await accessoriesRepository.save(accessory);
        }

        const saleItem = saleItemsRepository.create({
          phoneId: item.phoneId,
          accessoryId: item.accessoryId,
          itemName: item.itemName,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toFixed(2),
          totalPrice: (item.unitPrice * item.quantity).toFixed(2),
          sale,
        });
        items.push(saleItem);
      }

      sale.items = items;
      return salesRepository.save(sale);
    });
  }

  async findAll(currentUser: JwtPayload) {
    const qb = this.salesRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.items', 'items')
      .where('sale.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('sale.createdAt', 'DESC');

    if (currentUser.role === UserRole.BRANCH_MANAGER && currentUser.branchId) {
      qb.andWhere('sale.branchId = :branchId', { branchId: currentUser.branchId });
    }

    if (currentUser.role === UserRole.SALES_STAFF) {
      qb.andWhere('sale.createdByUserId = :userId', { userId: currentUser.sub });
    }

    return qb.getMany();
  }

  async findOne(currentUser: JwtPayload, id: string) {
    const sale = await this.salesRepository.findOne({ where: { id }, relations: ['items'] });
    if (!sale || sale.storeId !== currentUser.storeId) {
      throw new NotFoundException('Sale not found');
    }
    return sale;
  }

  async updateStatus(currentUser: JwtPayload, id: string, dto: UpdateSaleStatusDto) {
    return this.salesRepository.manager.transaction(async (manager) => {
      const salesRepository = manager.getRepository(Sale);
      const phonesRepository = manager.getRepository(Phone);
      const accessoriesRepository = manager.getRepository(Accessory);

      const sale = await this.findOne(currentUser, id);

      if (sale.status === SaleStatus.CANCELLED && dto.status !== SaleStatus.CANCELLED) {
        throw new BadRequestException('Cancelled sales cannot be re-opened');
      }

      if (sale.status !== SaleStatus.CANCELLED && dto.status === SaleStatus.CANCELLED) {
        if (!sale.items) {
          sale.items = await manager.getRepository(SaleItem).find({ where: { saleId: sale.id } });
        }

        for (const item of sale.items) {
          if (item.phoneId) {
            const phone = await phonesRepository.findOne({
              where: { id: item.phoneId, storeId: currentUser.storeId },
            });
            if (phone) {
              phone.quantity += item.quantity;
              await phonesRepository.save(phone);
            }
          }
          if (item.accessoryId) {
            const accessory = await accessoriesRepository.findOne({
              where: { id: item.accessoryId, storeId: currentUser.storeId },
            });
            if (accessory) {
              accessory.quantity += item.quantity;
              await accessoriesRepository.save(accessory);
            }
          }
        }
      }

      sale.status = dto.status;
      return salesRepository.save(sale);
    });
  }

  private generateSaleNumber(): string {
    const random = Math.floor(Math.random() * 9000) + 1000;
    return `SALE-${Date.now()}-${random}`;
  }

  private resolveSaleBranchId(currentUser: JwtPayload, requestedBranchId?: string): string | undefined {
    if (currentUser.accountType === AccountType.INDIVIDUAL) return undefined;

    if (currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) {
      if (!currentUser.branchId) {
        throw new BadRequestException('Branch is required for this user');
      }
      return currentUser.branchId;
    }

    return requestedBranchId ?? currentUser.branchId ?? undefined;
  }

  private async ensureBranchInStore(
    branchesRepository: Repository<Branch>,
    storeId: string,
    branchId: string,
  ) {
    const branch = await branchesRepository.findOne({ where: { id: branchId, storeId } });
    if (!branch) throw new NotFoundException('Branch not found');
  }
}
