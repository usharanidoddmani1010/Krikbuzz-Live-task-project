import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

let app: typeof import('../index.js').app;
beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  ({ app } = await import('../index.js'));
});

describe('health contract', () => {
  it('returns exactly the required JSON object', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});
