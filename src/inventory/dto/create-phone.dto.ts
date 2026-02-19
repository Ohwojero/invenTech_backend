import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreatePhoneDto {
  @IsOptional()
  @IsString()
  branchId?: string;

  @IsString()
  name!: string;

  @IsString()
  brand!: string;

  @IsString()
  model!: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  imei?: string;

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
