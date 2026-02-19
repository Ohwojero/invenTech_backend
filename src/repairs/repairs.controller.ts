import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateRepairDto } from './dto/create-repair.dto';
import { UpdateRepairDto } from './dto/update-repair.dto';
import { RepairsService } from './repairs.service';

@Controller('repairs')
export class RepairsController {
  constructor(private readonly repairsService: RepairsService) {}

  @Post()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.TECHNICIAN)
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateRepairDto) {
    return this.repairsService.create(user, dto);
  }

  @Get()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.TECHNICIAN, UserRole.PLATFORM_OWNER)
  findAll(@CurrentUser() user: JwtPayload) {
    return this.repairsService.findAll(user);
  }

  @Get(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.TECHNICIAN, UserRole.PLATFORM_OWNER)
  findOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.repairsService.findOne(user, id);
  }

  @Patch(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.TECHNICIAN)
  update(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: UpdateRepairDto) {
    return this.repairsService.update(user, id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER)
  remove(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.repairsService.remove(user, id);
  }
}
