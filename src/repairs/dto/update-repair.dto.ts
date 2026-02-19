import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { RepairStatus } from '../../common/enums/repair-status.enum';

export class UpdateRepairDto {
  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  assignedTechnicianId?: string;

  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsString()
  customerPhone?: string;

  @IsOptional()
  @IsString()
  deviceModel?: string;

  @IsOptional()
  @IsString()
  imei?: string;

  @IsOptional()
  @IsString()
  issue?: string;

  @IsOptional()
  @IsString()
  diagnosis?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  repairCost?: number;

  @IsOptional()
  @IsEnum(RepairStatus)
  status?: RepairStatus;

  @IsOptional()
  @IsDateString()
  dateReceived?: string;

  @IsOptional()
  @IsDateString()
  dateCompleted?: string;

  @IsOptional()
  @IsDateString()
  dateCollected?: string;
}
