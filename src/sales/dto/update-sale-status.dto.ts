import { IsEnum } from 'class-validator';
import { SaleStatus } from '../../common/enums/sale-status.enum';

export class UpdateSaleStatusDto {
  @IsEnum(SaleStatus)
  status!: SaleStatus;
}
