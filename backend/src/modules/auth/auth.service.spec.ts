import { jest } from '@jest/globals';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { AuthService } from './auth.service';

const fn = () => jest.fn<(...args: any[]) => any>();
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

describe('AuthService', () => {
  let users: any, jwt: any, config: any, tokens: any, service: AuthService;
  const user = { id: 'u1', email: 'a@b.com', fullName: 'A', role: 'USER', isActive: true, passwordHash: '' };

  beforeEach(async () => {
    user.passwordHash = await bcrypt.hash('correct-password', 4); // low cost: fast tests
    users = {
      findByEmail: fn().mockResolvedValue(null),
      findByEmailWithPassword: fn().mockResolvedValue(user),
      findById: fn().mockResolvedValue(user),
      create: fn().mockResolvedValue(user),
    };
    jwt = { signAsync: fn().mockResolvedValue('access-token') };
    config = { getOrThrow: fn().mockReturnValue('secret') };
    tokens = {
      findOne: fn(),
      update: fn().mockResolvedValue({ affected: 1 }),
      create: fn().mockImplementation((x) => x),
      save: fn().mockImplementation(async (x) => x),
    };
    service = new AuthService(users, jwt, config, tokens);
  });

  describe('register', () => {
    it('rejects an email that is already registered', async () => {
      users.findByEmail.mockResolvedValue(user);
      await expect(service.register({ email: 'a@b.com', password: 'x', fullName: 'A' } as any))
        .rejects.toBeInstanceOf(ConflictException);
    });

    it('stores a bcrypt hash, never the plain password', async () => {
      await service.register({ email: 'new@b.com', password: 'secret-pass', fullName: 'N' } as any);
      const arg = users.create.mock.calls[0][0];
      expect(arg.passwordHash).not.toBe('secret-pass');
      expect(await bcrypt.compare('secret-pass', arg.passwordHash)).toBe(true);
    });
  });

  describe('login', () => {
    it('returns tokens for valid credentials and stores only the refresh token hash', async () => {
      const res = await service.login({ email: 'a@b.com', password: 'correct-password' } as any);
      expect(res.accessToken).toBe('access-token');
      const saved = tokens.save.mock.calls[0][0];
      expect(saved.tokenHash).toBe(sha256(res.refreshToken));
      expect(saved.tokenHash).not.toBe(res.refreshToken);
    });

    it('gives the same error for a wrong password and an unknown user', async () => {
      const wrong = await service.login({ email: 'a@b.com', password: 'nope' } as any).catch((e) => e);
      users.findByEmailWithPassword.mockResolvedValue(null);
      const unknown = await service.login({ email: 'x@b.com', password: 'nope' } as any).catch((e) => e);
      expect(wrong).toBeInstanceOf(UnauthorizedException);
      expect(unknown).toBeInstanceOf(UnauthorizedException);
      expect(wrong.message).toBe(unknown.message);
    });

    it('rejects a deactivated account', async () => {
      users.findByEmailWithPassword.mockResolvedValue({ ...user, isActive: false });
      await expect(service.login({ email: 'a@b.com', password: 'correct-password' } as any))
        .rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    const stored = (over: any = {}) => ({
      id: 't1', userId: 'u1', familyId: 'fam-1', revokedAt: null,
      expiresAt: new Date(Date.now() + 86400000), ...over,
    });

    it('rejects a missing token', async () => {
      await expect(service.refresh(undefined)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an unknown token', async () => {
      tokens.findOne.mockResolvedValue(null);
      await expect(service.refresh('abc')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rotates: revokes the old token and keeps the same family', async () => {
      tokens.findOne.mockResolvedValue(stored());
      await service.refresh('raw');
      expect(tokens.save.mock.calls[0][0].familyId).toBe('fam-1');
      expect(tokens.update).toHaveBeenCalledTimes(1);
    });

    it('detects reuse of a revoked token and revokes the whole family', async () => {
      tokens.findOne.mockResolvedValue(stored({ revokedAt: new Date() }));
      await expect(service.refresh('raw')).rejects.toThrow(/reuse/i);
      expect(tokens.update.mock.calls[0][0]).toMatchObject({ familyId: 'fam-1' });
    });

    it('rejects an expired token', async () => {
      tokens.findOne.mockResolvedValue(stored({ expiresAt: new Date(Date.now() - 1000) }));
      await expect(service.refresh('raw')).rejects.toThrow(/expired/i);
    });

    it('loses the race when the guarded update affects 0 rows', async () => {
      tokens.findOne.mockResolvedValue(stored());
      tokens.update.mockResolvedValue({ affected: 0 });
      await expect(service.refresh('raw')).rejects.toThrow(/already used/i);
      expect(tokens.save).not.toHaveBeenCalled();
    });

    it('rejects when the user was deactivated since the last login', async () => {
      tokens.findOne.mockResolvedValue(stored());
      users.findById.mockResolvedValue({ ...user, isActive: false });
      await expect(service.refresh('raw')).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('revokes the token family', async () => {
      tokens.findOne.mockResolvedValue({ familyId: 'fam-1' });
      await service.logout('raw');
      expect(tokens.update.mock.calls[0][0]).toMatchObject({ familyId: 'fam-1' });
    });

    it('does nothing without a token', async () => {
      await service.logout(undefined);
      expect(tokens.findOne).not.toHaveBeenCalled();
    });
  });
});