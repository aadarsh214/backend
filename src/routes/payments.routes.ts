import { Router } from 'express';
import { paymentsController } from '../controllers/payments.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.post('/create', authenticate, paymentsController.createPayment);
router.post('/webhook/razorpay', paymentsController.razorpayWebhook);
router.post('/webhook/stripe', paymentsController.stripeWebhook);

export default router;
