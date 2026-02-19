import { IsEnum, IsOptional, IsString } from 'class-validator';
import { TransferStatus } from '../../common/enums/transfer-status.enum';

export class UpdateTransferStatusDto {
  @IsEnum(TransferStatus)
  status!: TransferStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}
