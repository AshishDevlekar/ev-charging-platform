import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshToken } from './entities/refresh-token.entity';

const REFRESH_DAYS = 7;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto) {
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('Email already registered');
    }
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.users.create({
      email: dto.email,
      passwordHash,
      fullName: dto.fullName,
      phone: dto.phone,
    });
    return this.issue(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmailWithPassword(dto.email);
    const ok = user && user.isActive && (await bcrypt.compare(dto.password, user.passwordHash));
    // same message for "no such user" and "wrong password": no account enumeration
    if (!user || !ok) throw new UnauthorizedException('Invalid email or password');
    return this.issue(user);
  }

  /** Exchange a refresh token for a new access token and a new refresh token (rotation). */
  async refresh(raw: string | undefined) {
    if (!raw) throw new UnauthorizedException('Missing refresh token');

    const stored = await this.tokens.findOne({ where: { tokenHash: sha256(raw) } });
    if (!stored) throw new UnauthorizedException('Invalid refresh token');

    // A used token came back: it may have been stolen. Revoke the whole family.
    if (stored.revokedAt) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Refresh token reuse detected, please log in again');
    }
    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    // Guarded update: if two requests race with the same token, only one wins.
    const res = await this.tokens.update({ id: stored.id, revokedAt: IsNull() }, { revokedAt: new Date() });
    if (!res.affected) throw new UnauthorizedException('Refresh token already used');

    // Re-read the user, so a role change or a deactivation takes effect at the next refresh.
    const user = await this.users.findById(stored.userId);
    if (!user || !user.isActive) throw new UnauthorizedException('Account unavailable');

    return this.issue(user, stored.familyId);
  }

  async logout(raw: string | undefined) {
    if (!raw) return;
    const stored = await this.tokens.findOne({ where: { tokenHash: sha256(raw) } });
    if (stored) await this.revokeFamily(stored.familyId);
  }

  private revokeFamily(familyId: string) {
    return this.tokens.update({ familyId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  private async issue(user: User, familyId: string = randomUUID()) {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email, role: user.role },
      { secret: this.config.getOrThrow<string>('jwt.accessSecret'), expiresIn: '15m' },
    );

    // 384 random bits. We store only the hash, so a database leak does not leak usable tokens.
    const refreshToken = randomBytes(48).toString('base64url');
    await this.tokens.save(
      this.tokens.create({
        userId: user.id,
        familyId,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_DAYS * 86400000),
      }),
    );

    return {
      accessToken,
      refreshToken, // the controller moves this into the cookie
      user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    };
  }
}