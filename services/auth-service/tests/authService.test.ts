import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '../src/errors/appError';
import { AuthService } from '../src/services/authService';
import { BcryptPasswordHasher } from '../src/services/passwordHasher';
import { JwtTokenService } from '../src/services/tokenService';
import { FakeUserRepository } from './fakeUserRepository';

describe('AuthService', () => {
  let userRepo: FakeUserRepository;
  let authService: AuthService;

  beforeEach(() => {
    userRepo = new FakeUserRepository();
    const hasher = new BcryptPasswordHasher();
    const tokens = new JwtTokenService('test-secret-key');
    authService = new AuthService(userRepo, hasher, tokens);
  });

  it('logs in with valid credentials and returns a token and role', async () => {
    await authService.createUser({
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin',
    });

    const result = await authService.login('admin@example.com', 'password123');
    expect(result.role).toBe('admin');
    expect(typeof result.token).toBe('string');
    expect(result.token.length).toBeGreaterThan(0);
  });

  it('returns the identical UNAUTHORIZED error for wrong password and unknown email', async () => {
    await authService.createUser({
      email: 'user@example.com',
      password: 'password123',
      role: 'editor',
    });

    let unknownEmailErr: AppError | undefined;
    let wrongPasswordErr: AppError | undefined;

    try {
      await authService.login('missing@example.com', 'password123');
    } catch (err) {
      unknownEmailErr = err as AppError;
    }

    try {
      await authService.login('user@example.com', 'wrong-pass');
    } catch (err) {
      wrongPasswordErr = err as AppError;
    }

    expect(unknownEmailErr).toBeInstanceOf(AppError);
    expect(wrongPasswordErr).toBeInstanceOf(AppError);
    expect(unknownEmailErr?.code).toBe('UNAUTHORIZED');
    expect(wrongPasswordErr?.code).toBe('UNAUTHORIZED');
    expect(unknownEmailErr?.statusCode).toBe(401);
    expect(wrongPasswordErr?.statusCode).toBe(401);
    expect(unknownEmailErr?.message).toBe(wrongPasswordErr?.message);
  });

  it('rejects duplicate email on user creation', async () => {
    await authService.createUser({
      email: 'dup@example.com',
      password: 'password123',
      role: 'editor',
    });

    await expect(
      authService.createUser({
        email: 'dup@example.com',
        password: 'password456',
        role: 'editor',
      })
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
    });
  });

  it('prevents deleting the last remaining admin', async () => {
    const admin = await authService.createUser({
      email: 'only-admin@example.com',
      password: 'password123',
      role: 'admin',
    });

    await expect(authService.deleteUser(admin.id)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
    });
  });

  it('rejects a password shorter than 8 characters', async () => {
    await expect(
      authService.createUser({
        email: 'short@example.com',
        password: 'short',
        role: 'editor',
      })
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
    });
  });

  it('signs tokens with a 1-hour expiry and rejects invalid roles', async () => {
    const admin = await authService.createUser({
      email: 'time@example.com',
      password: 'password123',
      role: 'admin',
    });
    const { token } = await authService.login(admin.email, 'password123');
    const decoded = jwt.decode(token) as { iat?: number; exp?: number } | null;
    expect(decoded?.exp && decoded?.iat ? decoded.exp - decoded.iat : 0).toBe(3600);

    await expect(
      authService.createUser({
        email: 'badrole@example.com',
        password: 'password123',
        role: 'superadmin',
      })
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
    });
  });

  it('throws NOT_FOUND when deleting an unknown user id', async () => {
    await expect(authService.deleteUser('unknown-id')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      statusCode: 404,
    });
  });
});
