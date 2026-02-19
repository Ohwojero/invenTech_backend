import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateAccessoryDto {
  @IsOptional()
  @IsString()
  branchId?: string;

  @IsString()
  name!: string;

  @IsString()
  category!: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsNumber()
  @Type(() => Number)
  @Min(0)
  costPrice!: number;

  @IsNumber()
  @Type(() => Number)
  @Min(0)
  sellingPrice!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantity!: number;
}
