import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { Branch } from '../common/entities/branch.entity';
import { User } from '../common/entities/user.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Branch)
    private readonly branchesRepository: Repository<Branch>,
  ) {}

  async create(currentUser: JwtPayload, dto: CreateUserDto): Promise<User> {
    this.ensureRoleAllowed(currentUser, dto.role);
    if (dto.accountType === AccountType.INDIVIDUAL && dto.branchId) {
      throw new BadRequestException('Individual accounts cannot be assigned to a branch');
    }
    if (dto.branchId) {
      await this.ensureBranchInStore(currentUser.storeId, dto.branchId);
    }

    const existing = await this.usersRepository.findOne({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already exists');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = this.usersRepository.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
      role: dto.role,
      accountType: dto.accountType,
      branchId: dto.branchId ?? undefined,
      storeId: currentUser.storeId,
    });
    return this.usersRepository.save(user);
  }

  async findAll(currentUser: JwtPayload): Promise<User[]> {
    const where: any =
      currentUser.role === UserRole.PLATFORM_OWNER ? {} : { storeId: currentUser.storeId };
    
    const users = await this.usersRepository.find({
      where,
      relations: ['branch'],
      order: { createdAt: 'DESC' },
    });
    
    // Platform owner sees ALL accounts
    if (currentUser.role === UserRole.PLATFORM_OWNER) {
      return users.filter(user => user.role !== UserRole.PLATFORM_OWNER);
    }
    
    // Other users: filter out super_admin and platform_owner from staff list
    return users.filter(user => 
      user.role !== UserRole.SUPER_ADMIN && 
      user.role !== UserRole.PLATFORM_OWNER
    );
  }

  async findOne(currentUser: JwtPayload, id: string): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id }, relations: ['branch'] });
    if (!user) throw new NotFoundException('User not found');
    
    // Platform owner can access all users
    if (currentUser.role === UserRole.PLATFORM_OWNER) {
      return user;
    }
    
    // Other users can only access users in their store
    if (user.storeId !== currentUser.storeId) {
      throw new NotFoundException('User not found');
    }
    
    return user;
  }

  async update(currentUser: JwtPayload, id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(currentUser, id);

    if (dto.email && dto.email !== user.email) {
      const exists = await this.usersRepository.findOne({ where: { email: dto.email } });
      if (exists) throw new ConflictException('Email already exists');
      user.email = dto.email;
    }

    if (dto.name) user.name = dto.name;
    if (dto.role) {
      this.ensureRoleAllowed(currentUser, dto.role);
      user.role = dto.role;
    }
    if (dto.accountType) {
      if (dto.accountType === AccountType.INDIVIDUAL && (dto.branchId ?? user.branchId)) {
        throw new BadRequestException('Individual accounts cannot be assigned to a branch');
      }
      user.accountType = dto.accountType;
    }
    if (dto.branchId !== undefined) {
      if (user.accountType === AccountType.INDIVIDUAL && dto.branchId) {
        throw new BadRequestException('Individual accounts cannot be assigned to a branch');
      }
      if (dto.branchId) {
        await this.ensureBranchInStore(currentUser.storeId, dto.branchId);
      }
      user.branchId = dto.branchId ?? undefined;
    }
    if (dto.password) user.passwordHash = await bcrypt.hash(dto.password, 10);
    if (dto.isActive !== undefined) user.isActive = dto.isActive;

    return this.usersRepository.save(user);
  }

  async remove(currentUser: JwtPayload, id: string): Promise<void> {
    const user = await this.findOne(currentUser, id);
    await this.usersRepository.remove(user);
  }

  private ensureRoleAllowed(currentUser: JwtPayload, role: UserRole) {
    if (currentUser.role === UserRole.PLATFORM_OWNER) return;
    if (currentUser.role === UserRole.SUPER_ADMIN) {
      if (role === UserRole.PLATFORM_OWNER) {
        throw new ForbiddenException('Cannot create platform owner users');
      }
      return;
    }
    if (currentUser.role === UserRole.BRANCH_MANAGER) {
      if (role !== UserRole.SALES_STAFF && role !== UserRole.TECHNICIAN) {
        throw new ForbiddenException('Branch managers can only create sales staff or technicians');
      }
      return;
    }
    throw new ForbiddenException('Not allowed to create users with this role');
  }

  private async ensureBranchInStore(storeId: string, branchId: string) {
    const branch = await this.branchesRepository.findOne({ where: { id: branchId, storeId } });
    if (!branch) throw new NotFoundException('Branch not found');
  }
}
