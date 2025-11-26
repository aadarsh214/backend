import { Router } from 'express';
import { candidatesController } from '../controllers/candidates.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validate, schemas } from '../middlewares/validate.middleware';

const router = Router();

router.get('/', candidatesController.getCandidates);
router.get('/me/applications', authenticate, requireRole('candidate'), candidatesController.getMyApplications);
router.get('/:id', candidatesController.getCandidate);
router.post('/', authenticate, requireRole('candidate'), validate(schemas.createCandidate), candidatesController.createOrUpdateProfile);

export default router;
