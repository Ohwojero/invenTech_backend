import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sale } from '../common/entities/sale.entity';
import { Store } from '../common/entities/store.entity';
import { User } from '../common/entities/user.entity';
import { SaleStatus } from '../common/enums/sale-status.enum';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
    @InjectRepository(Store)
    private readonly storesRepository: Repository<Store>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async getPlatformAnalytics() {
    const [monthlyPerformance, shopPerformance, totalStats] = await Promise.all([
      this.getMonthlyPerformance(),
      this.getShopPerformance(),
      this.getTotalStats(),
    ]);

    return {
      monthlyPerformance,
      shopPerformance,
      totalRevenue: totalStats.revenue,
      totalProfit: totalStats.profit,
      totalTransactions: totalStats.transactions,
      avgOrderValue: totalStats.avgOrderValue,
    };
  }

  private async getMonthlyPerformance() {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const sales = await this.salesRepository
      .createQueryBuilder('sale')
      .where('sale.createdAt >= :date', { date: sixMonthsAgo })
      .andWhere('sale.status = :status', { status: SaleStatus.COMPLETED })
      .getMany();

    const monthlyData = new Map<string, { revenue: number; transactions: number }>();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    sales.forEach((sale) => {
      const date = new Date(sale.createdAt);
      const monthKey = `${months[date.getMonth()]}`;
      const existing = monthlyData.get(monthKey) || { revenue: 0, transactions: 0 };
      existing.revenue += parseFloat(sale.total);
      existing.transactions += 1;
      monthlyData.set(monthKey, existing);
    });

    return Array.from(monthlyData.entries()).map(([month, data]) => ({
      month,
      revenue: Math.round(data.revenue),
      expenses: Math.round(data.revenue * 0.35),
      profit: Math.round(data.revenue * 0.65),
      transactions: data.transactions,
    }));
  }

  private async getShopPerformance() {
    const stores = await this.storesRepository
      .createQueryBuilder('store')
      .where('store.isActive = :isActive', { isActive: true })
      .getMany();

    const performance = await Promise.all(
      stores.map(async (store) => {
        const sales = await this.salesRepository
          .createQueryBuilder('sale')
          .where('sale.storeId = :storeId', { storeId: store.id })
          .andWhere('sale.status = :status', { status: SaleStatus.COMPLETED })
          .getMany();

        const revenue = sales.reduce((sum, sale) => sum + parseFloat(sale.total), 0);
        const orders = sales.length;

        return {
          name: store.name,
          revenue: Math.round(revenue),
          growth: Math.random() * 20 - 5,
          orders,
          rating: 4.0 + Math.random(),
        };
      }),
    );

    return performance.sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  }

  private async getTotalStats() {
    const sales = await this.salesRepository
      .createQueryBuilder('sale')
      .where('sale.status = :status', { status: SaleStatus.COMPLETED })
      .getMany();

    const revenue = sales.reduce((sum, sale) => sum + parseFloat(sale.total), 0);
    const profit = revenue * 0.65;
    const transactions = sales.length;
    const avgOrderValue = transactions > 0 ? Math.round(revenue / transactions) : 0;

    return {
      revenue: Math.round(revenue),
      profit: Math.round(profit),
      transactions,
      avgOrderValue,
    };
  }
}
