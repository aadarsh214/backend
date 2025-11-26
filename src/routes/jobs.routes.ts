import { Router } from 'express';
import { jobsController } from '../controllers/jobs.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate, schemas } from '../middlewares/validate.middleware';
import { postJobLimiter } from '../middlewares/rateLimit.middleware';

const router = Router();

router.get('/', jobsController.getJobs);
router.get('/feed/rss', jobsController.getRssFeed);
router.get('/feed/json', jobsController.getJsonFeed);
router.get('/feed/txt', jobsController.getTextFeed);
router.get('/:id', jobsController.getJob);
router.get('/slug/:slug', jobsController.getJob);
router.post('/', authenticate, requireRole('employer'), postJobLimiter, validate(schemas.createJob), jobsController.createJob);
router.patch('/:id', authenticate, requireRole('employer'), validate(schemas.updateJob), jobsController.updateJob);
router.delete('/:id', authenticate, requireRole('employer'), jobsController.deleteJob);

export default router;
