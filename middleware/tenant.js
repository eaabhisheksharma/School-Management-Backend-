// // middleware/tenant.js

// const { School } = require('../models');
// const { getRedisClient } = require('../config/redis');
// const logger = require('../utils/logger');
// const sequelize = require('../config/database').sequelize;

// /**
//  * Tenant identification middleware.
//  * Extracts school from subdomain/custom domain.
//  * Applies tenant context to req.
//  * Checks subscription status.
//  */
// const identifyTenant = async (req, res, next) => {
//   try {
//     const host = req.get('host') || req.get('x-forwarded-host') || req.get('x-real-ip');
    
//     if (!host) {
//       logger.warn('Tenant middleware: No host header');
//       return res.status(400).json({ error: 'Host header required' });
//     }

//     const redis = getRedisClient();
//     const cacheKey = `tenant:${host}`;

//     // Try cache first (5 min TTL)
//     let school = await redis.get(cacheKey);
//     if (school) {
//       school = JSON.parse(school);
//       req.school = school;
//       req.school_id = school.school_id;
//       return next();
//     }

//     // Parse host for subdomain/custom domain
//     const hostParts = host.split('.');
//     const potentialSubdomain = hostParts[0];
//     const isSubdomain = hostParts.length >= 3; // e.g., school1.example.com

//     let whereClause = { is_active: true };

//     if (isSubdomain) {
//       // Try subdomain match
//       whereClause.subdomain = potentialSubdomain;
//     } else {
//       // Try custom domain match
//       whereClause.custom_domain = host;
//     }

//     // Find school
//     school = await School.findOne({
//       where: whereClause
//     });

//     if (!school) {
//       // Fallback: try all active schools with subdomain match
//       if (isSubdomain) {
//         school = await School.findOne({
//           where: {
//             subdomain: potentialSubdomain,
//             is_active: true
//           }
//         });
//       }

//       if (!school) {
//         logger.warn(`Tenant not found for host: ${host}`);
//         return res.status(404).json({ 
//           error: 'School not found. Check your URL or subscription status.',
//           host: host,
//           debug_subdomain: potentialSubdomain
//         });
//       }
//     }

//     // Check subscription status
//     const now = new Date();
//     const subscriptionValid = school.subscription_status === 'active' ||
//       (school.subscription_status === 'trial' && school.trial_ends_at > now) ||
//       (school.subscription_ends_at && school.subscription_ends_at > now);

//     if (!subscriptionValid) {
//       logger.warn(`Subscription expired for school: ${school.school_id}`);
//       return res.status(403).json({
//         error: 'Subscription expired. Please renew to continue.',
//         school_name: school.school_name,
//         subscription_status: school.subscription_status
//       });
//     }

//     // Set tenant context
//     req.school = school;
//     req.school_id = school.school_id;

//     // Cache tenant resolution (5 min)
//     await redis.setex(cacheKey, 300, JSON.stringify(school.toJSON()));

//     // Set PostgreSQL session variable for RLS (Row Level Security)
//     await sequelize.query(`SELECT set_config('app.current_school_id', '${school.school_id}', false);`);

//     logger.info(`Tenant resolved: ${school.school_name} (${host}) [${school.subscription_plan}]`);
    
//     next();
//   } catch (error) {
//     logger.error('Tenant middleware error:', error);
//     res.status(500).json({ error: 'Server configuration error' });
//   }
// };



// /**
//  * Skip tenant middleware for specific paths (auth, super admin).
//  */
// const skipTenant = (req, res, next) => {
//   req.skipTenant = true;
//   next();
// };

// module.exports = {
//   identifyTenant,
//   skipTenant
// };




//Code updated 


// middleware/tenant.js

const { School } = require('../models');
const { getRedisClient } = require('../config/redis');
const logger = require('../utils/logger');
const { sequelize } = require('../config/database');

const CACHE_TTL_SECONDS = 300;
const BYPASS_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '::1'
]);

const BYPASS_PATHS = [
  '/api/auth/register-super-admin',
  '/api/auth/login-super-admin',
  '/api/auth/setup-super-admin',
  '/api/auth/verify-email',
  '/api/auth/verify-otp'
];

function normalizeHost(req) {
  const rawHost =
    req.get('x-forwarded-host') ||
    req.get('host') ||
    '';

  const host = rawHost.toString().trim().toLowerCase();
  const hostname = host.split(',')[0].trim().split(':')[0];
  return { rawHost, host, hostname };
}

function extractTenantKey(hostname) {
  const parts = hostname.split('.').filter(Boolean);

  if (parts.length < 3) {
    return {
      isSubdomain: false,
      potentialSubdomain: null
    };
  }

  return {
    isSubdomain: true,
    potentialSubdomain: parts[0]
  };
}

function shouldBypassTenant(req, hostname) {
  if (req.skipTenant) return true;
  if (BYPASS_HOSTNAMES.has(hostname)) return true;

  const path = req.originalUrl || req.url || '';
  if (BYPASS_PATHS.some((p) => path.startsWith(p))) return true;

  return false;
}

/**
 * Tenant identification middleware.
 * Extracts school from subdomain/custom domain.
 * Applies tenant context to req.
 * Checks subscription status.
 */
const identifyTenant = async (req, res, next) => {
  try {
    const { rawHost, host, hostname } = normalizeHost(req);

    if (!host) {
      logger.warn('Tenant middleware: No host header');
      return res.status(400).json({ error: 'Host header required' });
    }

    if (shouldBypassTenant(req, hostname)) {
      // On localhost/bypass, try to resolve school from the JWT token's school_id
      // so principal routes can still function without a subdomain
      const authHeader = req.headers.authorization || '';
      if (authHeader.startsWith('Bearer ')) {
        try {
          const jwt = require('jsonwebtoken');
          const token = authHeader.split(' ')[1];
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          if (decoded.school_id) {
            const school = await School.findOne({ where: { school_id: decoded.school_id, is_active: true } });
            if (school) {
              req.school = school;
              req.school_id = school.school_id;
              return next();
            }
          }
        } catch (_) {
          // Token invalid or missing school_id — continue without tenant
        }
      }
      req.school = null;
      req.school_id = null;
      return next();
    }

    const { isSubdomain, potentialSubdomain } = extractTenantKey(hostname);

    if (!isSubdomain && !req.get('x-forwarded-host') && !req.get('x-real-host')) {
      logger.warn(`Tenant middleware: invalid tenant host: ${rawHost}`);
      return res.status(404).json({
        error: 'School not found. Check your URL or subscription status.',
        host: rawHost,
        debug_subdomain: hostname
      });
    }

    const redis = getRedisClient();
    const cacheKey = `tenant:${hostname}`;

    let school = null;

    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        school = JSON.parse(cached);
      }
    } catch (cacheErr) {
      logger.warn('Tenant cache read failed:', cacheErr.message);
    }

    if (!school) {
      let whereClause = {
        is_active: true
      };

      if (isSubdomain) {
        whereClause.subdomain = potentialSubdomain;
      } else {
        whereClause.custom_domain = hostname;
      }

      school = await School.findOne({ where: whereClause });

      if (!school && isSubdomain) {
        school = await School.findOne({
          where: {
            subdomain: potentialSubdomain,
            is_active: true
          }
        });
      }

      if (!school) {
        logger.warn(`Tenant not found for host: ${rawHost}`);
        return res.status(404).json({
          error: 'School not found. Check your URL or subscription status.',
          host: rawHost,
          debug_subdomain: potentialSubdomain || hostname
        });
      }

      try {
        await redis.setex(cacheKey, CACHE_TTL_SECONDS, JSON.stringify(school.toJSON()));
      } catch (cacheErr) {
        logger.warn('Tenant cache write failed:', cacheErr.message);
      }
    }

    const now = new Date();
    const subscriptionValid =
      school.subscription_status === 'active' ||
      (school.subscription_status === 'trial' && (!school.trial_ends_at || new Date(school.trial_ends_at) > now)) ||
      (school.subscription_ends_at && new Date(school.subscription_ends_at) > now);

    if (!subscriptionValid) {
      logger.warn(`Subscription expired for school: ${school.school_id}`);
      return res.status(403).json({
        error: 'Subscription expired. Please renew to continue.',
        school_name: school.school_name,
        subscription_status: school.subscription_status
      });
    }

    req.school = school;
    req.school_id = school.school_id;

    try {
      await sequelize.query(
        'SELECT set_config(:key, :value, false)',
        {
          replacements: {
            key: 'app.current_school_id',
            value: String(school.school_id)
          }
        }
      );
    } catch (dbErr) {
      logger.warn('Failed to set tenant session variable:', dbErr.message);
    }

    logger.info(`Tenant resolved: ${school.school_name} (${rawHost}) [${school.subscription_plan}]`);
    return next();
  } catch (error) {
    logger.error('Tenant middleware error:', error);
    return res.status(500).json({ error: 'Server configuration error' });
  }
};

/**
 * Skip tenant middleware for specific paths (auth, super admin).
 */
const skipTenant = (req, res, next) => {
  req.skipTenant = true;
  next();
};

module.exports = {
  identifyTenant,
  skipTenant
};
