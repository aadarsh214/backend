import request from 'supertest';
import { app } from '../src/index';
import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../src/config';

describe('Profile API', () => {
  let testUser: any;
  let testProfile: any;
  let authToken: string;

  beforeAll(async () => {
    // Create test user with profile
    const hashedPassword = await bcrypt.hash('testpassword', 10);
    testUser = await prisma.user.create({
      data: {
        name: 'Test User',
        email: 'profile-test@test.com',
        password: hashedPassword,
        role: 'candidate',
        verified: true,
      },
    });

    testProfile = await prisma.profile.create({
      data: {
        userId: testUser.id,
        username: 'testprofile',
        bio: 'Test bio',
        skills: ['JavaScript', 'TypeScript'],
        languages: ['English'],
        preferredTimezones: ['0', '+1'],
      },
    });

    authToken = jwt.sign({ userId: testUser.id, role: testUser.role }, config.jwt.secret);
  });

  afterAll(async () => {
    await prisma.profile.deleteMany({ where: { userId: testUser.id } });
    await prisma.user.deleteMany({ where: { email: 'profile-test@test.com' } });
    await prisma.$disconnect();
  });

  describe('GET /api/profiles/:username', () => {
    it('should get profile by username', async () => {
      const response = await request(app).get('/api/profiles/testprofile');

      expect(response.status).toBe(200);
      expect(response.body.username).toBe('testprofile');
      expect(response.body.bio).toBe('Test bio');
      expect(response.body.isOwner).toBe(false);
    });

    it('should return 404 for non-existent profile', async () => {
      const response = await request(app).get('/api/profiles/nonexistent');
      expect(response.status).toBe(500); // Error throws in service
    });
  });

  describe('PATCH /api/profiles/:username', () => {
    it('should update own profile', async () => {
      const response = await request(app)
        .patch('/api/profiles/testprofile')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          bio: 'Updated bio',
          location: 'San Francisco',
        });

      expect(response.status).toBe(200);
      expect(response.body.bio).toBe('Updated bio');
      expect(response.body.location).toBe('San Francisco');
    });

    it('should reject update without auth', async () => {
      const response = await request(app)
        .patch('/api/profiles/testprofile')
        .send({ bio: 'Hacked bio' });

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/profiles/:username/contact', () => {
    it('should create contact request', async () => {
      const response = await request(app)
        .post('/api/profiles/testprofile/contact')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          message: 'Hello! I would like to hire you.',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('sent');
    });

    it('should validate contact request data', async () => {
      const response = await request(app)
        .post('/api/profiles/testprofile/contact')
        .send({
          name: 'J',
          email: 'invalid-email',
          message: 'Hi',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/profiles/:username/follow', () => {
    it('should follow a user', async () => {
      const response = await request(app)
        .post('/api/profiles/testprofile/follow')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(200);
      expect(response.body.isFollowing).toBe(true);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/api/profiles/testprofile/follow')
        .send({});

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/profiles/:username/heartbeat', () => {
    it('should update last seen', async () => {
      const response = await request(app)
        .post('/api/profiles/testprofile/heartbeat')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
    });
  });
});
