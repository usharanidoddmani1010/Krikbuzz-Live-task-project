import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/index.js';

let app: typeof import('../index.js').app;
let mockReadyState = 1;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-for-unit-tests-only-123456';
  ({ app } = await import('../index.js'));
  Object.defineProperty(mongoose.connection, 'readyState', {
    configurable: true,
    get: () => mockReadyState,
  });
});

afterEach(() => {
  mockReadyState = 1;
  vi.restoreAllMocks();
});

describe('auth routes', () => {
  it('normalizes email and name on signup, hashes password, and returns JWT', async () => {
    const findOneSpy = vi.spyOn(User, 'findOne').mockReturnValue({
      select: () => ({ lean: async () => null }),
    } as any);
    const createSpy = vi.spyOn(User, 'create').mockImplementation(async (doc: any) => ({
      _id: '507f1f77bcf86cd799439011',
      email: doc.email,
      name: doc.name,
      role: doc.role,
      passwordHash: doc.passwordHash,
    }) as any);

    const response = await request(app)
      .post('/api/auth/signup')
      .send({ email: '  NewFan@Example.COM ', password: 'strong-password-123', name: '  Cricket Fan  ' });

    expect(response.status).toBe(201);
    expect(findOneSpy).toHaveBeenCalledWith({ email: 'newfan@example.com' });
    expect(createSpy).toHaveBeenCalledTimes(1);
    const createdArg = createSpy.mock.calls[0]?.[0] as any;
    expect(createdArg.email).toBe('newfan@example.com');
    expect(createdArg.name).toBe('Cricket Fan');
    expect(createdArg.role).toBe('fan');
    expect(createdArg.passwordHash).not.toBe('strong-password-123');
    expect(await bcrypt.compare('strong-password-123', createdArg.passwordHash)).toBe(true);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user).toEqual({
      id: '507f1f77bcf86cd799439011',
      email: 'newfan@example.com',
      name: 'Cricket Fan',
      role: 'fan',
    });
  });

  it('returns 409 when normalized email already exists', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: '507f1f77bcf86cd799439011' }) }),
    } as any);

    const response = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'DUPLICATE@Example.com', password: 'strong-password-123', name: 'Fan' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'Email is already registered' });
  });

  it('does not report duplicate email on non-email 11000 index conflicts', async () => {
    vi.spyOn(User, 'findOne').mockReturnValue({
      select: () => ({ lean: async () => null }),
    } as any);
    vi.spyOn(User, 'create').mockRejectedValue({
      code: 11000,
      keyPattern: { username: 1 },
      keyValue: { username: null },
      message: 'E11000 duplicate key error collection: test.users index: username_1 dup key: { username: null }',
    });

    const response = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'fresh@example.com', password: 'strong-password-123', name: 'Fresh Fan' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Account could not be created due to a database index conflict' });
  });

  it('authenticates valid credentials with normalized email and rejects invalid passwords', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 10);
    const findOneSpy = vi.spyOn(User, 'findOne').mockResolvedValue({
      _id: '507f1f77bcf86cd799439012',
      email: 'fan@example.com',
      name: 'Fan User',
      role: 'fan',
      passwordHash,
    } as any);

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: '  FAN@Example.COM  ', password: 'correct-password' });

    expect(ok.status).toBe(200);
    expect(findOneSpy).toHaveBeenCalledWith({ email: 'fan@example.com' });
    expect(ok.body.token).toBeTruthy();
    expect(ok.body.user).toEqual({
      id: '507f1f77bcf86cd799439012',
      email: 'fan@example.com',
      name: 'Fan User',
      role: 'fan',
    });

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'fan@example.com', password: 'wrong-password' });

    expect(bad.status).toBe(401);
    expect(bad.body).toEqual({ error: 'Email or password is incorrect' });
  });

  it('returns 401 cleanly if stored user has no passwordHash and 503 if DB is disconnected', async () => {
    vi.spyOn(User, 'findOne').mockResolvedValue({
      _id: '507f1f77bcf86cd799439013',
      email: 'legacy@example.com',
    } as any);

    const legacy = await request(app)
      .post('/api/auth/login')
      .send({ email: 'legacy@example.com', password: 'any-password' });
    expect(legacy.status).toBe(401);
    expect(legacy.body).toEqual({ error: 'Email or password is incorrect' });

    mockReadyState = 0;
    const dbDown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'fan@example.com', password: 'any-password' });
    expect(dbDown.status).toBe(503);
    expect(dbDown.body).toEqual({ error: 'Database unavailable. Please try again.' });
  });
});
