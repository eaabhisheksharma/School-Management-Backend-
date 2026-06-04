// middleware/rateLimit.js

const rateLimit = require('express-rate-limit');
const logger = require('../utils/logger');

/**
 * Global rate limiter (Redis-backed).
 * 100 requests per 15 minutes per IP.
 */
const createGlobalRateLimit = () => {
  return rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests from this IP. Please try again later.'
    },
    handler: (req, res) => {
      logger.warn(`Rate limit exceeded: ${req.ip}`);
      res.status(429).json({
        error: 'Too many requests',
        retry_after: Math.ceil((15 * 60 * 1000 - Date.now()) / 1000)
      });
    },
    keyGenerator: (req) => {
      return req.ip || req.connection.remoteAddress;
    }
  });
};

/**
 * Authentication endpoint rate limiter.
 * 5 login attempts per 15 minutes per IP.
 */
const createAuthRateLimit = () => {
  return rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 login attempts
    message: {
      error: 'Too many login attempts. Try again in 15 minutes.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      return `${req.ip}:${req.body.email || 'unknown'}`
    }
  });
};

/**
 * Sensitive operation rate limiter.
 * 10 operations per hour per user (change password, etc.).
 */
const createSensitiveRateLimit = () => {
  return rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    message: {
      error: 'Too many sensitive operations. Wait 1 hour.'
    },
    keyGenerator: (req) => {
      return req.user ? `sensitive:${req.user.user_id}` : req.ip;
    }
  });
};

/**
 * File upload rate limiter.
 * 5 uploads per 30 minutes per IP.
 */
const createUploadRateLimit = () => {
  return rateLimit({
    windowMs: 30 * 60 * 1000, // 30 minutes
    max: 5, // 5 uploads
    message: {
      error: 'Too many file uploads. Please wait.'
    },
    keyGenerator: (req) => req.ip
  });
};

/**
 * API key rate limiter for external APIs (future).
 */
const createApiKeyRateLimit = (apiKey) => {
  return rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 60, // 60 calls per minute
    keyGenerator: () => apiKey
  });
};

module.exports = {
  globalRateLimit: createGlobalRateLimit(),
  authRateLimit: createAuthRateLimit(),
  sensitiveRateLimit: createSensitiveRateLimit,
  uploadRateLimit: createUploadRateLimit,
  apiKeyRateLimit: createApiKeyRateLimit
};
