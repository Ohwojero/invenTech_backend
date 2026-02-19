import { Controller, Get, Query } from '@nestjs/common';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { ReportsQueryDto } from './dto/reports-query.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.SALES_STAFF, UserRole.PLATFORM_OWNER)
  getSummary(@CurrentUser() user: JwtPayload, @Query() query: ReportsQueryDto) {
    return this.reportsService.getSummary(user, query);
  }

  @Get('sales')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.SALES_STAFF, UserRole.PLATFORM_OWNER)
  getSalesReport(@CurrentUser() user: JwtPayload, @Query() query: ReportsQueryDto) {
    return this.reportsService.getSalesReport(user, query);
  }

  @Get('expenses')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.SALES_STAFF, UserRole.PLATFORM_OWNER)
  getExpensesReport(@CurrentUser() user: JwtPayload, @Query() query: ReportsQueryDto) {
    return this.reportsService.getExpensesReport(user, query);
  }

  @Get('inventory')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.SALES_STAFF, UserRole.PLATFORM_OWNER)
  getInventoryReport(@CurrentUser() user: JwtPayload) {
    return this.reportsService.getInventoryReport(user);
  }
}
