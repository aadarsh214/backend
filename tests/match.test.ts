import request from 'supertest';
import { createApp } from '../src/index';

const app = createApp();

describe('Match API', () => {
  it('should require authentication', async () => {
    const res = await request(app)
      .post('/api/match')
      .send({ jobDescription: 'Looking for a React developer' });
    
    expect(res.status).toBe(401);
  });
});
