import { Router } from 'express';
import { matchController } from '../controllers/match.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate, schemas } from '../middlewares/validate.middleware';
import { aiLimiter } from '../middlewares/rateLimit.middleware';

const router = Router();

router.post('/', authenticate, aiLimiter, validate(schemas.match), matchController.findMatches);

export default router;
