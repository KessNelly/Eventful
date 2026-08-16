import request from 'supertest';
import app from '../../src/app';

// Note: These tests require a running database or full mocking of Prisma.
// For CI, use a test database or mock the service layer.

describe('Auth API (integration skeleton)', () => {
  it('GET /api/v1/health should return healthy', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('healthy');
  });

  it('POST /api/v1/auth/register should validate body', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'bad', password: '123' });
    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/auth/login should require valid body', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({});
    expect(res.status).toBe(422);
  });
});
