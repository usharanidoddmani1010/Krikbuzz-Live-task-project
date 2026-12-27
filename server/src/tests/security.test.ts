import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

let app: typeof import('../index.js').app;
beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = '';
  ({ app } = await import('../index.js'));
});

describe('security setup behavior', () => {
  it('refuses signup until an operator configures a JWT secret', async () => {
    const response = await request(app).post('/api/auth/signup').send({ email: 'fan@example.com', password: 'long-password', name: 'Fan' });
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: 'Authentication is not configured' });
  });

  it('does not allow an unauthenticated simulator request', async () => {
    const response = await request(app).post('/api/matches/demo/simulate');
    expect(response.status).toBe(503);
    expect(response.body.error).toBe('Authentication is not configured');
  });
});
