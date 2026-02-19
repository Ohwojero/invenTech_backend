import { Body, Controller, Get, Post } from '@nestjs/common';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateAccessoryDto } from './dto/create-accessory.dto';
import { CreatePhoneDto } from './dto/create-phone.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('phones')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER)
  createPhone(@CurrentUser() user: JwtPayload, @Body() dto: CreatePhoneDto) {
    return this.inventoryService.createPhone(user, dto);
  }

  @Get('phones')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.SALES_STAFF, UserRole.PLATFORM_OWNER)
  listPhones(@CurrentUser() user: JwtPayload) {
    return this.inventoryService.listPhones(user);
  }

  @Post('accessories')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.SALES_STAFF)
  createAccessory(@CurrentUser() user: JwtPayload, @Body() dto: CreateAccessoryDto) {
    return this.inventoryService.createAccessory(user, dto);
  }

  @Get('accessories')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.SALES_STAFF, UserRole.PLATFORM_OWNER)
  listAccessories(@CurrentUser() user: JwtPayload) {
    return this.inventoryService.listAccessories(user);
  }
}
