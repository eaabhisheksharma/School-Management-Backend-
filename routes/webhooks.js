// routes/webhooks.js

const express = require('express');
const router = express.Router();
const paymentService = require('../services/paymentService');
const logger = require('../utils/logger');

/**
 * Webhook Routes (Razorpay, SMS, Email).
 * No auth/tenant middleware.
 */

// Razorpay webhook (Payment confirmation)
router.post('/razorpay', express.raw({ type: '*/*' }), async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const payload = req.body.toString();

    const event = JSON.parse(payload);
    
    // Verify signature
    if (!paymentService.verifyWebhookSignature(payload, signature)) {
      return res.status(400).json({ error: 'Invalid signature' });
    }

    // Handle subscription events
    await paymentService.handleSubscriptionWebhook(event, payload);

    logger.info('Razorpay webhook processed:', event.event);
    res.status(200).json({ success: true });
  } catch (error) {
    logger.error('Razorpay webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

module.exports = router;
