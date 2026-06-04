// 



const express = require('express');
const { identifyTenant, skipTenant } = require('../middleware/tenant');
const { globalRateLimit } = require('../middleware/rateLimit');
const authenticateJWT = require('../middleware/auth');
const logger = require('../utils/logger');

const createApiRouter = () => {
  const router = express.Router();

  router.use(globalRateLimit);

  router.get('/health', (req, res) => {
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      env: process.env.NODE_ENV,
      models: Object.keys(req.app.locals.models || {}).length - 2
    });
  });

  router.get('/public/plans', (req, res) => {
    try {
      const { getPublicPlans } = require('../config/plans');
      res.json({ success: true, data: getPublicPlans() });
    } catch (e) {
      res.status(500).json({ error: 'Plans unavailable' });
    }
  });

  router.use('/auth', skipTenant);
  try {
    router.use('/auth', require('./auth'));
  } catch (e) {
    logger.warn('Auth routes unavailable:', e);
  }

  try {
    router.use('/super-admin', skipTenant, authenticateJWT, require('./superadmin'));
  } catch (e) {
    logger.warn('Superadmin routes disabled:', e);
  }

  router.use(identifyTenant);
  router.use(authenticateJWT);

  try {
    router.use('/principal', require('./principal'));
  } catch (e) {
    logger.warn('Principal routes disabled:', e);
  }

  try {
    router.use('/teacher', require('./teacher'));
    router.use('/teachers', require('./teacher'));
  } catch (e) {
    logger.warn('Teacher routes disabled:', e);
  }

  try {
    router.use('/student', require('./student'));
    router.use('/students', require('./student'));
  } catch (e) {
    logger.warn('Student routes disabled:', e);
  }

  try {
    router.use('/parent', require('./parent'));
  } catch (e) {
    logger.warn('Parent routes disabled:', e);
  }

  try {
    router.use('/school', require('./school'));
  } catch (e) {
    logger.warn('School routes disabled:', e);
  }

  try {
    router.use('/notices', require('./notices'));
  } catch (e) {
    logger.warn('Notices disabled:', e);
  }

  try {
    router.use('/upload', require('./upload'));
  } catch (e) {
    logger.warn('Upload disabled:', e);
  }

  try {
    router.use('/webhooks/razorpay', skipTenant, require('./webhooks'));
  } catch (e) {
    logger.warn('Webhooks disabled:', e);
  }

  router.use('*', (req, res) => {
    res.status(404).json({
      error: 'API endpoint not found',
      path: req.originalUrl
    });
  });

  logger.info('✅ API Router ready (with safe mounting)');
  return router;
};

module.exports = createApiRouter();