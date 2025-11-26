import { Router } from 'express';
import { profileController } from '../controllers/profile.controller';
import { authenticate, optionalAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { rateLimitStrict, rateLimitModerate } from '../middlewares/rateLimit.middleware';
import { z } from 'zod';

const router = Router();

// Validation schemas
const contactSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  message: z.string().min(10).max(2000),
  resumeUrl: z.string().url().optional(),
});

const messageSchema = z.object({
  subject: z.string().min(3).max(200),
  message: z.string().min(10).max(5000),
});

const updateProfileSchema = z.object({
  displayName: z.string().max(100).optional(),
  bio: z.string().max(2000).optional(),
  avatarUrl: z.string().url().optional(),
  location: z.string().max(100).optional(),
  residency: z.string().max(100).optional(),
  nationality: z.string().max(100).optional(),
  emailNotifications: z.boolean().optional(),
  gender: z.string().max(50).optional(),
  skills: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
  preferredPayCurrency: z.string().max(10).optional(),
  preferredPayMin: z.number().int().positive().optional(),
  hourlyPayMin: z.number().int().positive().optional(),
  hourlyCurrency: z.string().max(10).optional(),
  preferredTimezones: z.array(z.string()).optional(),
  available: z.boolean().optional(),
  availableFrom: z.string().or(z.date()).optional(),
  badges: z.any().optional(),
  employment: z.any().optional(),
  sideProjects: z.any().optional(),
  education: z.any().optional(),
  contactUrl: z.string().url().optional(),
  website: z.string().url().optional(),
  telegram: z.string().max(100).optional(),
  github: z.string().max(100).optional(),
  twitter: z.string().max(100).optional(),
  linkedin: z.string().url().optional(),
  nomadList: z.string().max(100).optional(),
  instagram: z.string().max(100).optional(),
});

// Public routes
router.get('/resolve-old/:oldUsername', profileController.resolveOldUsername.bind(profileController));
router.get('/:username', optionalAuth, profileController.getProfile.bind(profileController));

// Contact (rate-limited)
router.post(
  '/:username/contact',
  rateLimitStrict,
  validate(contactSchema),
  profileController.contactUser.bind(profileController)
);

// Protected routes
router.post(
  '/:username/message',
  authenticate,
  rateLimitModerate,
  validate(messageSchema),
  profileController.sendMessage.bind(profileController)
);

router.post('/:username/follow', authenticate, profileController.followUser.bind(profileController));

router.delete('/:username/follow', authenticate, profileController.unfollowUser.bind(profileController));

router.patch(
  '/:username',
  authenticate,
  validate(updateProfileSchema),
  profileController.updateProfile.bind(profileController)
);

router.post('/:username/heartbeat', authenticate, profileController.heartbeat.bind(profileController));

router.delete('/:username', authenticate, profileController.deleteAccount.bind(profileController));

export default router;
