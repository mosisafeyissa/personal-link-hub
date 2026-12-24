import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AuthService } from '../src/services/authService';
import { BcryptPasswordHasher } from '../src/services/passwordHasher';
import { JwtTokenService } from '../src/services/tokenService';
import { FakeUserRepository } from './fakeUserRepository';

describe('auth-service routes', () => {
  let app: ReturnType<typeof createApp>;
  let authService: AuthService;

  beforeEach(async () => {
    const userRepo = new FakeUserRepository();
    const hasher = new BcryptPasswordHasher();
    const tokenService = new JwtTokenService('test-secret-key');
    authService = new AuthService(userRepo, hasher, tokenService);
    app = createApp({ authService, tokenService });

    await authService.createUser({
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin',
    });
    await authService.createUser({
      email: 'editor@example.com',
      password: 'password123',
      role: 'editor',
    });
  });

  it('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('POST /auth/login returns a token', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.role).toBe('admin');
    expect(typeof res.body.token).toBe('string');
  });

  it('GET /auth/me without a token returns 401', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /users with an editor token returns 403', async () => {
    const { token } = await authService.login('editor@example.com', 'password123');
    const res = await request(app)
      .get('/users')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('GET /users with an admin token returns 200 and no password hashes', async () => {
    const { token } = await authService.login('admin@example.com', 'password123');
    const res = await request(app)
      .get('/users')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(2);
    for (const user of res.body) {
      expect(user.passwordHash).toBeUndefined();
      expect(user.password_hash).toBeUndefined();
    }
  });

  it('POST /auth/verify returns role for a valid token and 401 otherwise', async () => {
    const { token } = await authService.login('editor@example.com', 'password123');

    const validRes = await request(app).post('/auth/verify').send({ token });
    expect(validRes.status).toBe(200);
    expect(validRes.body.role).toBe('editor');
    expect(typeof validRes.body.userId).toBe('string');

    const invalidRes = await request(app)
      .post('/auth/verify')
      .send({ token: 'not-a-valid-token' });
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /auth/me with a valid token returns userId, email, and role', async () => {
    const { token } = await authService.login('admin@example.com', 'password123');
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.email).toBe('admin@example.com');
    expect(res.body.role).toBe('admin');
    expect(typeof res.body.userId).toBe('string');
  });

  it('POST /users and DELETE /users/:id work for admin and return 201 / 204', async () => {
    const { token } = await authService.login('admin@example.com', 'password123');

    const createRes = await request(app)
      .post('/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'new@example.com', password: 'password123', role: 'editor' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.email).toBe('new@example.com');
    expect(createRes.body.passwordHash).toBeUndefined();

    const delRes = await request(app)
      .delete(`/users/${createRes.body.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(204);
  });
});
