import { Request, Response } from 'express';
import { paymentsService } from '../services/payments.service';
import { asyncHandler } from '../middlewares/error.middleware';
import { logger } from '../lib/logger';

export class PaymentsController {
  /**
   * POST /api/payments/create
   */
  createPayment = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { amount, currency, jobId, provider } = req.body;

    const result = await paymentsService.createPayment(userId, {
      amount,
      currency,
      jobId,
      provider,
    });

    res.status(201).json({
      message: 'Payment created successfully',
      ...result,
    });
  });

  /**
   * POST /api/payments/webhook/razorpay
   */
  razorpayWebhook = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const signature = req.headers['x-razorpay-signature'] as string;

    if (!signature) {
      res.status(400).json({ error: 'Missing signature' });
      return;
    }

    // Verify webhook signature
    const isValid = paymentsService.verifyRazorpayWebhook(req.body, signature);

    if (!isValid) {
      logger.warn('Invalid Razorpay webhook signature');
      res.status(400).json({ error: 'Invalid signature' });
      return;
    }

    const event = req.body.event;
    const payload = req.body.payload.payment.entity;

    logger.info(`Razorpay webhook event: ${event}`);

    // Handle payment success
    if (event === 'payment.captured') {
      await paymentsService.handlePaymentSuccess(payload.order_id, 'razorpay');
    } else if (event === 'payment.failed') {
      await paymentsService.handlePaymentFailure(payload.order_id);
    }

    res.json({ success: true });
  });

  /**
   * POST /api/payments/webhook/stripe
   */
  stripeWebhook = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const signature = req.headers['stripe-signature'] as string;

    if (!signature) {
      res.status(400).json({ error: 'Missing signature' });
      return;
    }

    // Verify and construct event
    const event = paymentsService.verifyStripeWebhook(req.body, signature);

    logger.info(`Stripe webhook event: ${event.type}`);

    // Handle payment success
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as any;
      await paymentsService.handlePaymentSuccess(paymentIntent.id, 'stripe');
    } else if (event.type === 'payment_intent.payment_failed') {
      const paymentIntent = event.data.object as any;
      await paymentsService.handlePaymentFailure(paymentIntent.id);
    }

    res.json({ received: true });
  });
}

export const paymentsController = new PaymentsController();
