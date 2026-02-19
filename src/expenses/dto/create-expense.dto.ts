import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ExpenseCategory } from '../../common/enums/expense-category.enum';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

export class CreateExpenseDto {
  @IsOptional()
  @IsString()
  branchId?: string;

  @IsEnum(ExpenseCategory)
  category!: ExpenseCategory;

  @IsNumber()
  @Type(() => Number)
  @Min(0)
  amount!: number;

  @IsString()
  description!: string;

  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @IsDateString()
  date!: string;
}
