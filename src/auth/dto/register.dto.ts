import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { AccountType } from '../../common/enums/account-type.enum';
import { UserRole } from '../../common/enums/user-role.enum';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsEnum(UserRole)
  role!: UserRole;

  @IsEnum(AccountType)
  accountType!: AccountType;

  @IsString()
  storeName!: string;

  @IsOptional()
  @IsString()
  branchId?: string;
}
