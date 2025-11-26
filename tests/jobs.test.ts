import request from 'supertest';
import { createApp } from '../src/index';

const app = createApp();

describe('Jobs API', () => {
  it('should get jobs list', async () => {
    const res = await request(app).get('/api/jobs');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('jobs');
  });

  it('should get job by slug', async () => {
    const res = await request(app).get('/api/jobs/slug/senior-full-stack-developer-techcorp');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('job');
  });
});
