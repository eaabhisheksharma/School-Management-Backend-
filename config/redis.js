// config/redis.js

/**
 * Central Redis client initialization.
 * Used for: caching, queues (Bull), rate limiting tokens, etc.
 */

const redis = require('redis');
const logger = require('../utils/logger');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

let client;

/**
 * Initialize Redis client once at app start.
 * Call this in app.js before you start the server.
 */
async function initRedis() {
  if (client) {
    return client;
  }

  // Skip Redis if URL is not configured
  if (!REDIS_URL || REDIS_URL === '' || REDIS_URL === 'redis://') {
    logger.warn('⚠️  Redis URL not configured - caching disabled');
    return null;
  }

  try {
    client = redis.createClient({
      url: REDIS_URL,
      socket: {
        reconnectStrategy(retries) {
          if (retries > 3) {
            logger.warn('Redis reconnect attempts exhausted - caching disabled');
            return false; // Stop reconnecting
          }
          return Math.min(retries * 500, 2000);
        },
        keepAlive: 1_000 * 60,
        connectTimeout: 5000 // 5 second timeout
      }
    });

    client.on('connect', () => {
      logger.info('✅ Redis: connecting...');
    });

    client.on('ready', () => {
      logger.info('✅ Redis: connected and ready');
    });

    client.on('error', (err) => {
      logger.warn('⚠️  Redis error (non-fatal):', err.message);
    });

    client.on('reconnecting', () => {
      logger.warn('⚠️  Redis: reconnecting...');
    });

    await client.connect();
    return client;
  } catch (error) {
    logger.warn('⚠️  Redis connection failed - continuing without cache:', error.message);
    client = null;
    return null;
  }
}

/**
 * Get already-initialized Redis client.
 * Throws if called before initRedis().
 */
function getRedisClient() {
  return client; // Return null if not initialized (graceful degradation)
}

/**
 * Simple helpers for caching patterns.
 */

async function setCache(key, value, ttlSeconds = 3600) {
  const cli = getRedisClient();
  if (!cli) return; // Gracefully skip if Redis unavailable
  try {
    const payload = typeof value === 'string' ? value : JSON.stringify(value);
    await cli.set(key, payload, { EX: ttlSeconds });
  } catch (error) {
    logger.warn('Cache set failed (non-fatal):', error.message);
  }
}

async function getCache(key) {
  const cli = getRedisClient();
  if (!cli) return null; // Gracefully return null if Redis unavailable
  try {
    const data = await cli.get(key);
    if (!data) return null;
    try {
      return JSON.parse(data);
    } catch {
      return data;
    }
  } catch (error) {
    logger.warn('Cache get failed (non-fatal):', error.message);
    return null;
  }
}

async function delCache(key) {
  const cli = getRedisClient();
  if (!cli) return; // Gracefully skip if Redis unavailable
  try {
    await cli.del(key);
  } catch (error) {
    logger.warn('Cache delete failed (non-fatal):', error.message);
  }
}

module.exports = {
  initRedis,
  getRedisClient,
  setCache,
  getCache,
  delCache
};
