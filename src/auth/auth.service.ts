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
    if (dto.role !== UserRole.SUPER_ADMIN) {
      throw new BadRequestException('Only super admin registration is allowed');
    }
    if (dto.accountType === AccountType.INDIVIDUAL && dto.branchId) {
      throw new BadRequestException('Individual accounts cannot be assigned to a branch');
    }

    const existing = await this.usersRepository.findOne({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already exists');

    const store = this.storesRepository.create({
      name: dto.storeName,
      accountType: dto.accountType,
    });
    const savedStore = await this.storesRepository.save(store);

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = this.usersRepository.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
      role: UserRole.SUPER_ADMIN,
      accountType: dto.accountType,
      branchId: dto.accountType === AccountType.INDIVIDUAL ? undefined : (dto.branchId ?? undefined),
      storeId: savedStore.id,
    });
    const savedUser = await this.usersRepository.save(user);

    return this.issueTokens(savedUser);
  }

  async login(dto: LoginDto) {
    const user = await this.usersRepository.findOne({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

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

    const refreshPayload: RefreshJwtPayload = { ...jwtPayload, tokenId };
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
