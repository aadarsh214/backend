import request from 'supertest';
import { createApp } from '../src/index';

const app = createApp();

describe('Auth API', () => {
  it('should signup a new user', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({
        name: 'Test User',
        email: `test${Date.now()}@example.com`,
        password: 'password123',
        role: 'candidate',
      });
    
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toHaveProperty('email');
  });

  it('should login existing user', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'candidate@remoteiq.in',
        password: 'password123',
      });
    
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
  });
});
