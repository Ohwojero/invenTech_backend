import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { Accessory } from '../common/entities/accessory.entity';
import { Expense } from '../common/entities/expense.entity';
import { Phone } from '../common/entities/phone.entity';
import { Sale } from '../common/entities/sale.entity';
import { SaleStatus } from '../common/enums/sale-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { ReportsQueryDto } from './dto/reports-query.dto';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
    @InjectRepository(Expense)
    private readonly expensesRepository: Repository<Expense>,
    @InjectRepository(Phone)
    private readonly phonesRepository: Repository<Phone>,
    @InjectRepository(Accessory)
    private readonly accessoriesRepository: Repository<Accessory>,
  ) {}

  async getSummary(currentUser: JwtPayload, query: ReportsQueryDto) {
    const salesQb = this.salesRepository
      .createQueryBuilder('sale')
      .where('sale.storeId = :storeId', { storeId: currentUser.storeId });

    const expensesQb = this.expensesRepository
      .createQueryBuilder('expense')
      .where('expense.storeId = :storeId', { storeId: currentUser.storeId });

    if (query.from) {
      salesQb.andWhere('sale.createdAt >= :from', { from: `${query.from}T00:00:00.000Z` });
      expensesQb.andWhere('expense.date >= :fromDate', { fromDate: query.from });
    }
    if (query.to) {
      salesQb.andWhere('sale.createdAt <= :to', { to: `${query.to}T23:59:59.999Z` });
      expensesQb.andWhere('expense.date <= :toDate', { toDate: query.to });
    }

    if ((currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) && currentUser.branchId) {
      salesQb.andWhere('sale.branchId = :branchId', { branchId: currentUser.branchId });
      expensesQb.andWhere('expense.branchId = :branchId', { branchId: currentUser.branchId });
    }

    if (currentUser.role === UserRole.SALES_STAFF) {
      salesQb.andWhere('sale.createdByUserId = :userId', { userId: currentUser.sub });
      expensesQb.andWhere('expense.createdByUserId = :userId', { userId: currentUser.sub });
    }

    const salesAgg = await salesQb
      .select('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(sale.total), 0)', 'revenue')
      .addSelect(
        `SUM(CASE WHEN sale.status = :completed THEN 1 ELSE 0 END)`,
        'completedCount',
      )
      .addSelect(
        `SUM(CASE WHEN sale.status = :pending THEN 1 ELSE 0 END)`,
        'pendingCount',
      )
      .addSelect(
        `SUM(CASE WHEN sale.status = :cancelled THEN 1 ELSE 0 END)`,
        'cancelledCount',
      )
      .setParameters({
        completed: SaleStatus.COMPLETED,
        pending: SaleStatus.PENDING,
        cancelled: SaleStatus.CANCELLED,
      })
      .getRawOne<{
        count: string;
        revenue: string;
        completedCount: string;
        pendingCount: string;
        cancelledCount: string;
      }>();

    const expensesAgg = await expensesQb
      .select('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(expense.amount), 0)', 'total')
      .getRawOne<{ count: string; total: string }>();

    const totalSales = Number(salesAgg?.count ?? 0);
    const totalRevenue = Number(salesAgg?.revenue ?? 0);
    const totalExpenses = Number(expensesAgg?.total ?? 0);

    return {
      totalSales,
      totalRevenue,
      totalExpenses,
      netProfit: Number((totalRevenue - totalExpenses).toFixed(2)),
      completedSales: Number(salesAgg?.completedCount ?? 0),
      pendingSales: Number(salesAgg?.pendingCount ?? 0),
      cancelledSales: Number(salesAgg?.cancelledCount ?? 0),
      totalExpenseEntries: Number(expensesAgg?.count ?? 0),
    };
  }

  async getSalesReport(currentUser: JwtPayload, query: ReportsQueryDto) {
    const limit = query.limit ?? 100;
    const qb = this.salesRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.items', 'items')
      .where('sale.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('sale.createdAt', 'DESC')
      .take(limit);

    if (query.from) {
      qb.andWhere('sale.createdAt >= :from', { from: `${query.from}T00:00:00.000Z` });
    }
    if (query.to) {
      qb.andWhere('sale.createdAt <= :to', { to: `${query.to}T23:59:59.999Z` });
    }
    if ((currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) && currentUser.branchId) {
      qb.andWhere('sale.branchId = :branchId', { branchId: currentUser.branchId });
    }
    if (currentUser.role === UserRole.SALES_STAFF) {
      qb.andWhere('sale.createdByUserId = :userId', { userId: currentUser.sub });
    }

    const data = await qb.getMany();
    return { count: data.length, data };
  }

  async getExpensesReport(currentUser: JwtPayload, query: ReportsQueryDto) {
    const limit = query.limit ?? 100;
    const qb = this.expensesRepository
      .createQueryBuilder('expense')
      .where('expense.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('expense.date', 'DESC')
      .take(limit);

    if (query.from) {
      qb.andWhere('expense.date >= :fromDate', { fromDate: query.from });
    }
    if (query.to) {
      qb.andWhere('expense.date <= :toDate', { toDate: query.to });
    }
    if ((currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) && currentUser.branchId) {
      qb.andWhere('expense.branchId = :branchId', { branchId: currentUser.branchId });
    }
    if (currentUser.role === UserRole.SALES_STAFF) {
      qb.andWhere('expense.createdByUserId = :userId', { userId: currentUser.sub });
    }

    const data = await qb.getMany();
    return { count: data.length, data };
  }

  async getInventoryReport(currentUser: JwtPayload) {
    const phoneQb = this.phonesRepository
      .createQueryBuilder('phone')
      .where('phone.storeId = :storeId', { storeId: currentUser.storeId });
    const accessoryQb = this.accessoriesRepository
      .createQueryBuilder('accessory')
      .where('accessory.storeId = :storeId', { storeId: currentUser.storeId });

    if ((currentUser.role === UserRole.BRANCH_MANAGER || currentUser.role === UserRole.SALES_STAFF) && currentUser.branchId) {
      phoneQb.andWhere('phone.branchId = :branchId', { branchId: currentUser.branchId });
      accessoryQb.andWhere('accessory.branchId = :branchId', { branchId: currentUser.branchId });
    }

    const [phoneAgg, accessoryAgg, lowPhones, lowAccessories] = await Promise.all([
      phoneQb
        .clone()
        .select('COUNT(*)', 'count')
        .addSelect('COALESCE(SUM(phone.quantity), 0)', 'quantity')
        .addSelect('COALESCE(SUM(phone.quantity * phone.sellingPrice), 0)', 'value')
        .getRawOne<{ count: string; quantity: string; value: string }>(),
      accessoryQb
        .clone()
        .select('COUNT(*)', 'count')
        .addSelect('COALESCE(SUM(accessory.quantity), 0)', 'quantity')
        .addSelect('COALESCE(SUM(accessory.quantity * accessory.sellingPrice), 0)', 'value')
        .getRawOne<{ count: string; quantity: string; value: string }>(),
      phoneQb
        .clone()
        .andWhere('phone.quantity <= :lowThreshold', { lowThreshold: 5 })
        .orderBy('phone.quantity', 'ASC')
        .take(20)
        .getMany(),
      accessoryQb
        .clone()
        .andWhere('accessory.quantity <= :lowThreshold', { lowThreshold: 5 })
        .orderBy('accessory.quantity', 'ASC')
        .take(20)
        .getMany(),
    ]);

    return {
      phones: {
        distinctItems: Number(phoneAgg?.count ?? 0),
        totalQuantity: Number(phoneAgg?.quantity ?? 0),
        estimatedSalesValue: Number(phoneAgg?.value ?? 0),
      },
      accessories: {
        distinctItems: Number(accessoryAgg?.count ?? 0),
        totalQuantity: Number(accessoryAgg?.quantity ?? 0),
        estimatedSalesValue: Number(accessoryAgg?.value ?? 0),
      },
      lowStock: {
        phones: lowPhones,
        accessories: lowAccessories,
      },
    };
  }
}
