const Razorpay = require('razorpay');
const crypto = require('crypto');
const logger = require('../utils/logger');

let razorpay = null;
const getRazorpay = () => {
  if (!razorpay) {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      throw new Error('Razorpay credentials not configured (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)');
    }
    razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });
  }
  return razorpay;
};

class PaymentService {
  async createSubscriptionOrder(schoolId, planId, billingCycle = 'monthly') {
    const { plans } = require('../config/plans');
    const plan = plans[planId];
    
    if (!plan) {
      throw new Error('Invalid plan');
    }

    const amount = billingCycle === 'annual' 
      ? plan.price_annually * 100 
      : plan.price_monthly * 100;

    const order = await getRazorpay().orders.create({
      amount,
      currency: 'INR',
      receipt: `sub_${schoolId}_${Date.now()}`,
      notes: {
        school_id: schoolId,
        plan_id: planId,
        billing_cycle: billingCycle
      }
    });

    return order;
  }

  verifyWebhookSignature(payload, signature) {
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(payload)
      .digest('hex');

    return signature === expectedSignature;
  }

  async handleSubscriptionWebhook(event, payload) {
    if (!this.verifyWebhookSignature(payload, event.signature)) {
      throw new Error('Invalid webhook signature');
    }

    const { School } = require('../models');
    
    switch (event.event) {
      case 'subscription.activated':
        // Activate subscription
        await School.update({
          subscription_status: 'active',
          subscription_starts_at: new Date(),
          subscription_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }, {
          where: { school_id: payload.school_id }
        });
        break;

      case 'subscription.cancelled':
        await School.update({
          subscription_status: 'cancelled'
        }, {
          where: { school_id: payload.school_id }
        });
        break;
    }
  }
}

module.exports = new PaymentService();
