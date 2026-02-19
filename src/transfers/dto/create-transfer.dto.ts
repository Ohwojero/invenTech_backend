import { Type } from 'class-transformer';
import { IsArray, IsIn, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

class CreateTransferItemDto {
  @IsIn(['phone', 'accessory'])
  itemType!: 'phone' | 'accessory';

  @IsString()
  itemId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  quantity!: number;
}

export class CreateTransferDto {
  @IsOptional()
  @IsString()
  fromBranchId?: string;

  @IsString()
  toBranchId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTransferItemDto)
  items!: CreateTransferItemDto[];

  @IsOptional()
  @IsString()
  notes?: string;
}

export { CreateTransferItemDto };
