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
import { Expense } from '../common/entities/expense.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense)
    private readonly expensesRepository: Repository<Expense>,
    @InjectRepository(Branch)
    private readonly branchesRepository: Repository<Branch>,
  ) {}

  async create(currentUser: JwtPayload, dto: CreateExpenseDto) {
    const branchId = await this.resolveBranchId(currentUser, dto.branchId);
    const expense = this.expensesRepository.create({
      storeId: currentUser.storeId,
      branchId,
      createdByUserId: currentUser.sub,
      category: dto.category,
      amount: dto.amount.toFixed(2),
      description: dto.description,
      paymentMethod: dto.paymentMethod,
      date: dto.date,
    });
    return this.expensesRepository.save(expense);
  }

  async findAll(currentUser: JwtPayload) {
    const qb = this.expensesRepository
      .createQueryBuilder('expense')
      .where('expense.storeId = :storeId', { storeId: currentUser.storeId })
      .orderBy('expense.date', 'DESC');

    if (currentUser.role === UserRole.BRANCH_MANAGER && currentUser.branchId) {
      qb.andWhere('expense.branchId = :branchId', { branchId: currentUser.branchId });
    }
    return qb.getMany();
  }

  async findOne(currentUser: JwtPayload, id: string) {
    const expense = await this.expensesRepository.findOne({ where: { id } });
    if (!expense || expense.storeId !== currentUser.storeId) {
      throw new NotFoundException('Expense not found');
    }
    return expense;
  }

  async update(currentUser: JwtPayload, id: string, dto: UpdateExpenseDto) {
    const expense = await this.findOne(currentUser, id);
    if (dto.branchId !== undefined) {
      expense.branchId = await this.resolveBranchId(currentUser, dto.branchId);
    }
    if (dto.category) expense.category = dto.category;
    if (dto.amount !== undefined) expense.amount = dto.amount.toFixed(2);
    if (dto.description) expense.description = dto.description;
    if (dto.paymentMethod) expense.paymentMethod = dto.paymentMethod;
    if (dto.date) expense.date = dto.date;
    return this.expensesRepository.save(expense);
  }

  async remove(currentUser: JwtPayload, id: string) {
    if (currentUser.role === UserRole.SALES_STAFF) {
      throw new ForbiddenException('Sales staff cannot delete expenses');
    }
    const expense = await this.findOne(currentUser, id);
    await this.expensesRepository.remove(expense);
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
        throw new ForbiddenException('Cannot create expenses for another branch');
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
