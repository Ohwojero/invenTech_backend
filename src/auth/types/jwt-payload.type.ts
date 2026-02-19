import { AccountType } from '../../common/enums/account-type.enum';
import { UserRole } from '../../common/enums/user-role.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  accountType: AccountType;
  storeId: string;
  branchId?: string | null;
}

export interface RefreshJwtPayload extends JwtPayload {
  tokenId: string;
}
