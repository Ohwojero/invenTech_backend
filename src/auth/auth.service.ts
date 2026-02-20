import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { AccountType } from '../common/enums/account-type.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { RefreshToken } from '../common/entities/refresh-token.entity';
import { Store } from '../common/entities/store.entity';
import { User } from '../common/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload, RefreshJwtPayload } from './types/jwt-payload.type';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Store)
    private readonly storesRepository: Repository<Store>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    console.log('[AUTH] ===== REGISTRATION START =====');
    console.log('[AUTH] Received dto:', JSON.stringify(dto));
    
    if (dto.role !== UserRole.SUPER_ADMIN) {
      console.log('[AUTH] Registration failed: Invalid role:', dto.role);
      throw new BadRequestException('Only super admin registration is allowed');
    }
    if (dto.accountType === AccountType.INDIVIDUAL && dto.branchId) {
      console.log('[AUTH] Registration failed: Individual account with branch');
      throw new BadRequestException('Individual accounts cannot be assigned to a branch');
    }

    console.log('[AUTH] Checking for existing user with email:', dto.email);
    const existing = await this.usersRepository.findOne({ where: { email: dto.email } });
    if (existing) {
      console.log('[AUTH] Registration failed: Email already exists:', dto.email);
      throw new ConflictException('Email already exists');
    }
    console.log('[AUTH] No existing user found, proceeding with registration');

    console.log('[AUTH] Creating store:', dto.storeName);
    const store = this.storesRepository.create({
      name: dto.storeName,
      accountType: dto.accountType,
    });
    console.log('[AUTH] Store entity created:', store);
    
    let savedStore: Store;
    try {
      savedStore = await this.storesRepository.save(store);
      console.log('[AUTH] ✅ Store saved successfully with ID:', savedStore.id);
      
      // Verify store was actually saved
      const verifyStore = await this.storesRepository.findOne({ where: { id: savedStore.id } });
      console.log('[AUTH] Store verification:', verifyStore ? 'Found in DB' : 'NOT FOUND IN DB');
    } catch (error) {
      console.error('[AUTH] ❌ Error saving store:', error);
      throw error;
    }

    console.log('[AUTH] Creating user with storeId:', savedStore.id);
    const passwordHash = await bcrypt.hash(dto.password, 10);
    console.log('[AUTH] Password hashed successfully');
    
    const user = this.usersRepository.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
      role: UserRole.SUPER_ADMIN,
      accountType: dto.accountType,
      branchId: dto.accountType === AccountType.INDIVIDUAL ? undefined : (dto.branchId ?? undefined),
      storeId: savedStore.id,
      isActive: true,
    });
    console.log('[AUTH] User entity created:', { email: user.email, storeId: user.storeId });
    
    let savedUser: User;
    try {
      savedUser = await this.usersRepository.save(user);
      console.log('[AUTH] ✅ User saved successfully with ID:', savedUser.id);
      
      // Verify user was actually saved
      const verifyUser = await this.usersRepository.findOne({ where: { id: savedUser.id } });
      console.log('[AUTH] User verification:', verifyUser ? 'Found in DB' : 'NOT FOUND IN DB');
    } catch (error) {
      console.error('[AUTH] ❌ Error saving user:', error);
      // Rollback: delete the store if user creation fails
      try {
        await this.storesRepository.remove(savedStore);
        console.log('[AUTH] Store rolled back due to user creation failure');
      } catch (rollbackError) {
        console.error('[AUTH] Error rolling back store:', rollbackError);
      }
      throw error;
    }

    console.log('[AUTH] ===== REGISTRATION SUCCESS =====');
    return this.issueTokens(savedUser);
  }

  async login(dto: LoginDto) {
    console.log('[AUTH] ===== LOGIN START =====');
    console.log('[AUTH] Login attempt for email:', dto.email);
    
    const user = await this.usersRepository.findOne({ where: { email: dto.email } });
    console.log('[AUTH] User found:', user ? 'Yes' : 'No');
    
    if (!user) {
      console.log('[AUTH] Login failed: User not found');
      throw new UnauthorizedException('Invalid credentials');
    }

    console.log('[AUTH] User details:', { id: user.id, email: user.email, role: user.role });
    
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    console.log('[AUTH] Password valid:', valid ? 'Yes' : 'No');
    
    if (!valid) {
      console.log('[AUTH] Login failed: Invalid password');
      throw new UnauthorizedException('Invalid credentials');
    }

    console.log('[AUTH] ===== LOGIN SUCCESS =====');
    return this.issueTokens(user);
  }

  async refresh(dto: RefreshTokenDto) {
    let payload: RefreshJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshJwtPayload>(dto.refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const existing = await this.refreshTokenRepository.findOne({
      where: { tokenId: payload.tokenId, userId: payload.sub, revoked: false },
    });
    if (!existing) throw new UnauthorizedException('Refresh token not found');
    if (existing.expiresAt.getTime() < Date.now()) throw new UnauthorizedException('Refresh token expired');

    const isMatch = await bcrypt.compare(dto.refreshToken, existing.tokenHash);
    if (!isMatch) throw new UnauthorizedException('Invalid refresh token');

    existing.revoked = true;
    await this.refreshTokenRepository.save(existing);

    const user = await this.usersRepository.findOne({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('User not found');

    return this.issueTokens(user);
  }

  async logout(dto: RefreshTokenDto) {
    try {
      const payload = await this.jwtService.verifyAsync<RefreshJwtPayload>(dto.refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
      const existing = await this.refreshTokenRepository.findOne({
        where: { tokenId: payload.tokenId, userId: payload.sub, revoked: false },
      });
      if (existing) {
        existing.revoked = true;
        await this.refreshTokenRepository.save(existing);
      }
    } catch {
      return { success: true };
    }
    return { success: true };
  }

  private async issueTokens(user: User) {
    const tokenId = uuid();
    const jwtPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      accountType: user.accountType,
      storeId: user.storeId,
      branchId: user.branchId ?? null,
    };

    const refreshPayload: RefreshJwtPayload = {
      ...jwtPayload,
      tokenId,
    };

    const accessToken = await this.jwtService.signAsync(jwtPayload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpires'),
    });
    const refreshToken = await this.jwtService.signAsync(refreshPayload, {
      secret: this.config.get<string>('jwt.refreshSecret'),
      expiresIn: this.config.get<string>('jwt.refreshExpires'),
    });

    const tokenHash = await bcrypt.hash(refreshToken, 10);
    const refreshEntity = this.refreshTokenRepository.create({
      userId: user.id,
      tokenId,
      tokenHash,
      expiresAt: this.resolveExpiryDate(this.config.get<string>('jwt.refreshExpires', '7d')),
      revoked: false,
    });
    await this.refreshTokenRepository.save(refreshEntity);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        accountType: user.accountType,
        storeId: user.storeId,
        branchId: user.branchId ?? null,
        isActive: user.isActive,
      },
    };
  }

  private resolveExpiryDate(duration: string): Date {
    const now = Date.now();
    const match = duration.match(/^(\d+)([smhd])$/);
    if (!match) return new Date(now + 7 * 24 * 60 * 60 * 1000);

    const value = Number(match[1]);
    const unit = match[2];
    const unitMs: Record<string, number> = {
      s: 1000,
      m: 60_000,
      h: 3_600_000,
      d: 86_400_000,
    };
    return new Date(now + value * unitMs[unit]);
  }
}
