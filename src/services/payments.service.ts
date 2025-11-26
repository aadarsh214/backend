import Razorpay from 'razorpay';
import Stripe from 'stripe';
import crypto from 'crypto';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { AppError } from '../middlewares/error.middleware';

export class PaymentsService {
  private razorpay: Razorpay | null = null;
  private stripe: Stripe | null = null;

  constructor() {
    if (config.payments.razorpay.keyId && config.payments.razorpay.keySecret) {
      this.razorpay = new Razorpay({
        key_id: config.payments.razorpay.keyId,
        key_secret: config.payments.razorpay.keySecret,
      });
      logger.info('Razorpay initialized');
    }

    if (config.payments.stripe.secretKey) {
      this.stripe = new Stripe(config.payments.stripe.secretKey, {
        apiVersion: '2023-10-16',
      });
      logger.info('Stripe initialized');
    }

    if (!this.razorpay && !this.stripe) {
      logger.warn('No payment provider configured');
    }
  }

  /**
   * Create payment order (Razorpay or Stripe)
   */
  async createPayment(
    userId: string,
    data: {
      amount: number;
      currency: string;
      jobId?: string;
      provider?: 'razorpay' | 'stripe';
    }
  ) {
    const provider = data.provider || (this.razorpay ? 'razorpay' : 'stripe');

    if (provider === 'razorpay' && this.razorpay) {
      return this.createRazorpayOrder(userId, data);
    } else if (provider === 'stripe' && this.stripe) {
      return this.createStripePaymentIntent(userId, data);
    } else {
      throw new AppError(400, `Payment provider ${provider} not configured`);
    }
  }

  /**
   * Create Razorpay order
   */
  private async createRazorpayOrder(userId: string, data: { amount: number; currency: string; jobId?: string }) {
    if (!this.razorpay) {
      throw new AppError(500, 'Razorpay not configured');
    }

    const order = await this.razorpay.orders.create({
      amount: data.amount, // Amount in paise
      currency: data.currency,
      receipt: `order_${Date.now()}`,
    });

    // Create transaction record
    const transaction = await prisma.transaction.create({
      data: {
        userId,
        provider: 'razorpay',
        providerId: order.id,
        amount: data.amount,
        currency: data.currency,
        status: 'pending',
        metadata: data.jobId ? { jobId: data.jobId } : undefined,
      },
    });

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      transaction,
    };
  }

  /**
   * Create Stripe payment intent
   */
  private async createStripePaymentIntent(userId: string, data: { amount: number; currency: string; jobId?: string }) {
    if (!this.stripe) {
      throw new AppError(500, 'Stripe not configured');
    }

    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: data.amount, // Amount in cents
      currency: data.currency.toLowerCase(),
      metadata: {
        userId,
        ...(data.jobId && { jobId: data.jobId }),
      },
    });

    // Create transaction record
    const transaction = await prisma.transaction.create({
      data: {
        userId,
        provider: 'stripe',
        providerId: paymentIntent.id,
        amount: data.amount,
        currency: data.currency,
        status: 'pending',
        metadata: data.jobId ? { jobId: data.jobId } : undefined,
      },
    });

    return {
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      transaction,
    };
  }

  /**
   * Verify Razorpay webhook signature
   */
  verifyRazorpayWebhook(body: any, signature: string): boolean {
    if (!config.payments.razorpay.keySecret) {
      throw new AppError(500, 'Razorpay secret not configured');
    }

    const expectedSignature = crypto
      .createHmac('sha256', config.payments.razorpay.keySecret)
      .update(JSON.stringify(body))
      .digest('hex');

    return expectedSignature === signature;
  }

  /**
   * Verify Stripe webhook signature
   */
  verifyStripeWebhook(body: string | Buffer, signature: string): Stripe.Event {
    if (!this.stripe || !config.payments.stripe.webhookSecret) {
      throw new AppError(500, 'Stripe webhook secret not configured');
    }

    return this.stripe.webhooks.constructEvent(body, signature, config.payments.stripe.webhookSecret);
  }

  /**
   * Handle successful payment
   */
  async handlePaymentSuccess(providerId: string, _provider: 'razorpay' | 'stripe') {
    // Find transaction first
    const transaction = await prisma.transaction.findFirst({
      where: { providerId },
    });

    if (!transaction) {
      throw new AppError(404, 'Transaction not found');
    }

    // Update transaction
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: 'completed' },
    });

    // If payment was for featuring a job, update the job
    if (transaction.metadata && typeof transaction.metadata === 'object' && 'jobId' in transaction.metadata) {
      const jobId = (transaction.metadata as any).jobId;
      await prisma.job.update({
        where: { id: jobId },
        data: { featured: true },
      });
      logger.info(`Job ${jobId} marked as featured`);
    }

    return transaction;
  }

  /**
   * Handle failed payment
   */
  async handlePaymentFailure(providerId: string) {
    // Find transaction first
    const transaction = await prisma.transaction.findFirst({
      where: { providerId },
    });

    if (!transaction) {
      throw new AppError(404, 'Transaction not found');
    }

    // Update transaction
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: 'failed' },
    });

    return transaction;
  }
}

export const paymentsService = new PaymentsService();
