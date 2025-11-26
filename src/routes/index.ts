import { Router } from 'express';
import { jobsController } from '../controllers/jobs.controller';
import { profileController } from '../controllers/profile.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate, schemas } from '../middlewares/validate.middleware';
import authRoutes from './auth.routes';
import jobsRoutes from './jobs.routes';
import candidatesRoutes from './candidates.routes';
import matchRoutes from './match.routes';
import paymentsRoutes from './payments.routes';
import sitemapRoutes from './sitemap.routes';
import profileRoutes from './profile.routes';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount routes
router.use('/auth', authRoutes);
router.use('/jobs', jobsRoutes);
router.use('/candidates', candidatesRoutes);
router.use('/match', matchRoutes);
router.use('/payments', paymentsRoutes);
router.use('/profiles', profileRoutes);
router.use('/', sitemapRoutes);

// Apply route
router.post('/apply', authenticate, requireRole('candidate'), validate(schemas.apply), jobsController.applyToJob);

// Profile username update for current user
router.patch(
  '/profile/username',
  authenticate,
  validate(schemas.updateUsername),
  profileController.updateUsername.bind(profileController)
);

export default router;
