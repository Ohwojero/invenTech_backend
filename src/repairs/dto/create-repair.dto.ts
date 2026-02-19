import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { RepairStatus } from '../../common/enums/repair-status.enum';

export class CreateRepairDto {
  @IsOptional()
  @IsString()
  branchId?: string;

  @IsOptional()
  @IsString()
  assignedTechnicianId?: string;

  @IsString()
  customerName!: string;

  @IsString()
  customerPhone!: string;

  @IsString()
  deviceModel!: string;

  @IsOptional()
  @IsString()
  imei?: string;

  @IsString()
  issue!: string;

  @IsOptional()
  @IsString()
  diagnosis?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  repairCost!: number;

  @IsOptional()
  @IsEnum(RepairStatus)
  status?: RepairStatus;

  @IsDateString()
  dateReceived!: string;

  @IsOptional()
  @IsDateString()
  dateCompleted?: string;

  @IsOptional()
  @IsDateString()
  dateCollected?: string;
}
