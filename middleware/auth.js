// const jwt = require('jsonwebtoken');
// const { User } = require('../models');
// const logger = require('../utils/logger');

// const authenticateJWT = async (req, res, next) => {
//   try {
//     const token = req.header('Authorization')?.replace('Bearer ', '');
    
//     if (!token) {
//       return res.status(401).json({ error: 'Access denied. No token provided.' });
//     }

//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
//     // CRITICAL: Verify token's school_id matches request's school_id
//     if (decoded.school_id !== req.school_id) {
//       return res.status(403).json({ error: 'Access denied. Invalid tenant.' });
//     }

//     // Fetch fresh user data
//     const user = await User.findOne({
//       where: {
//         user_id: decoded.user_id,
//         school_id: req.school_id,
//         is_active: true
//       }
//     });

//     if (!user) {
//       return res.status(401).json({ error: 'User not found or inactive.' });
//     }

//     req.user = {
//       user_id: user.user_id,
//       school_id: user.school_id,
//       email: user.email,
//       role: user.role,
//       permissions: decoded.permissions || []
//     };

//     logger.info(`User authenticated: ${user.email} (${user.role})`);
//     next();
//   } catch (error) {
//     logger.warn('JWT verification failed:', error.message);
//     res.status(401).json({ error: 'Invalid token.' });
//   }
// };

// module.exports = authenticateJWT;




// // middleware/auth.js - PRODUCTION READY
// 'use strict';

// const jwt = require('jsonwebtoken');
// const { User } = require('../models');
// const logger = require('../utils/logger');

// // ============================================
// // AUTHENTICATE JWT (Main middleware)
// // ============================================
// const authenticateJWT = async (req, res, next) => {
//   try {
//     // Extract token from Authorization header
//     const authHeader = req.headers.authorization;

//     if (!authHeader || !authHeader.startsWith('Bearer ')) {
//       return res.status(401).json({
//         success: false,
//         error: 'Access denied. No token provided.'
//       });
//     }

//     const token = authHeader.split(' ')[1];

//     // Verify token signature + expiry
//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.JWT_SECRET);
//     } catch (jwtError) {
//       if (jwtError.name === 'TokenExpiredError') {
//         return res.status(401).json({
//           success: false,
//           error: 'Token expired. Please refresh your token.',
//           code: 'TOKEN_EXPIRED'
//         });
//       }
//       if (jwtError.name === 'JsonWebTokenError') {
//         return res.status(401).json({
//           success: false,
//           error: 'Invalid token.',
//           code: 'TOKEN_INVALID'
//         });
//       }
//       throw jwtError; // unexpected error — let catch block handle
//     }

//     // ── Tenant isolation check ──
//     // Super admin has no school_id — skip school check for them
//     if (decoded.role !== 'superadmin') {

//       // req.school_id is set by tenant middleware (from subdomain/header)
//       // If tenant middleware ran and set a school, JWT must match it
//       if (req.school_id && decoded.school_id !== req.school_id) {
//         logger.warn(
//           `Tenant mismatch: jwt_school=${decoded.school_id} req_school=${req.school_id} user=${decoded.email}`
//         );
//         return res.status(403).json({
//           success: false,
//           error: 'Access denied. Token does not match current tenant.',
//           code: 'TENANT_MISMATCH'
//         });
//       }

//       // Token must have a school_id for non-superadmin users
//       if (!decoded.school_id) {
//         return res.status(403).json({
//           success: false,
//           error: 'Access denied. Token missing school context.',
//           code: 'MISSING_SCHOOL'
//         });
//       }
//     }

//     // ── Fetch fresh user from DB ──
//     // This ensures deactivated accounts are rejected even with valid tokens
//     const whereClause = {
//       user_id: decoded.user_id,
//       is_active: true
//     };

//     // Super admin has no school_id in DB
//     if (decoded.role !== 'superadmin') {
//       whereClause.school_id = decoded.school_id;
//     }

//     const user = await User.findOne({ where: whereClause });

//     if (!user) {
//       return res.status(401).json({
//         success: false,
//         error: 'User not found or account deactivated.',
//         code: 'USER_NOT_FOUND'
//       });
//     }

//     // ── Attach user to request ──
//     req.user = {
//       user_id:     user.user_id,
//       school_id:   user.school_id || null,
//       email:       user.email,
//       first_name:  user.first_name,
//       last_name:   user.last_name,
//       role:        user.role,
//       permissions: decoded.permissions || []
//     };

//     logger.info(`Authenticated: ${user.email} (${user.role}) school=${user.school_id || 'superadmin'}`);
//     next();

//   } catch (error) {
//     logger.error('authenticateJWT unexpected error:', {
//       message: error.message,
//       stack: error.stack
//     });
//     return res.status(500).json({
//       success: false,
//       error: 'Authentication error. Please try again.'
//     });
//   }
// };

// // ============================================
// // AUTHENTICATE — SUPER ADMIN ONLY
// // Skips school/tenant check entirely
// // ============================================
// const authenticateSuperAdmin = async (req, res, next) => {
//   try {
//     const authHeader = req.headers.authorization;

//     if (!authHeader || !authHeader.startsWith('Bearer ')) {
//       return res.status(401).json({
//         success: false,
//         error: 'Access denied. No token provided.'
//       });
//     }

//     const token = authHeader.split(' ')[1];

//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.JWT_SECRET);
//     } catch (jwtError) {
//       return res.status(401).json({
//         success: false,
//         error: jwtError.name === 'TokenExpiredError'
//           ? 'Token expired.'
//           : 'Invalid token.'
//       });
//     }

//     if (decoded.role !== 'superadmin') {
//       return res.status(403).json({
//         success: false,
//         error: 'Access denied. Super admin only.'
//       });
//     }

//     const user = await User.findOne({
//       where: { user_id: decoded.user_id, role: 'superadmin', is_active: true }
//     });

//     if (!user) {
//       return res.status(401).json({
//         success: false,
//         error: 'Super admin account not found or deactivated.'
//       });
//     }

//     req.user = {
//       user_id:    user.user_id,
//       school_id:  null,
//       email:      user.email,
//       first_name: user.first_name,
//       last_name:  user.last_name,
//       role:       'superadmin',
//       permissions: []
//     };

//     next();

//   } catch (error) {
//     logger.error('authenticateSuperAdmin error:', error);
//     return res.status(500).json({
//       success: false,
//       error: 'Authentication error.'
//     });
//   }
// };

// // ============================================
// // OPTIONAL AUTH
// // Attaches user if token present, continues even if not
// // Useful for public routes that show extra data when logged in
// // ============================================
// const optionalAuth = async (req, res, next) => {
//   try {
//     const authHeader = req.headers.authorization;

//     if (!authHeader || !authHeader.startsWith('Bearer ')) {
//       req.user = null;
//       return next(); // no token — continue without user
//     }

//     const token = authHeader.split(' ')[1];

//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.JWT_SECRET);
//     } catch {
//       req.user = null;
//       return next(); // invalid token — continue without user
//     }

//     const user = await User.findOne({
//       where: { user_id: decoded.user_id, is_active: true }
//     });

//     req.user = user ? {
//       user_id:    user.user_id,
//       school_id:  user.school_id || null,
//       email:      user.email,
//       role:       user.role,
//       permissions: decoded.permissions || []
//     } : null;

//     next();

//   } catch (error) {
//     logger.error('optionalAuth error:', error);
//     req.user = null;
//     next(); // always continue
//   }
// };

// // ============================================
// // EXPORTS
// // ============================================

// // Default export — used by most route files as:
// // const authenticateJWT = require('../middleware/auth')
// module.exports = authenticateJWT;

// // Named exports — for files that need specific variants:
// // const { authenticateSuperAdmin, optionalAuth } = require('../middleware/auth')
// module.exports.authenticateJWT       = authenticateJWT;
// module.exports.authenticateSuperAdmin = authenticateSuperAdmin;
// module.exports.optionalAuth          = optionalAuth;



// program change 



// //src/middleware/auth.js
// 'use strict';

// const jwt = require('jsonwebtoken');
// const { User } = require('../models');
// const logger = require('../utils/logger');

// const PUBLIC_ROUTES = [
//   '/api/auth/register-super-admin',
//   '/api/auth/login-super-admin',
//   '/api/auth/register',
//   '/api/auth/login',
//   '/api/auth/verify-email',
//   '/api/auth/verify-otp',
//   '/api/auth/forgot-password',
//   '/api/auth/reset-password',
//   '/api/auth/resend-verification'
// ];

// function isPublicRoute(req) {
//   const path = req.originalUrl || req.url || '';
//   return PUBLIC_ROUTES.some((route) => path.startsWith(route));
// }

// function extractToken(req) {
//   const authHeader = req.headers.authorization || '';
//   if (!authHeader.startsWith('Bearer ')) return null;
//   return authHeader.split(' ')[1];
// }

// // ============================================
// // AUTHENTICATE JWT (Main middleware)
// // ============================================
// const authenticateJWT = async (req, res, next) => {
//   try {
//     if (isPublicRoute(req)) {
//       return next();
//     }

//     const token = extractToken(req);

//     if (!token) {
//       return res.status(401).json({
//         success: false,
//         error: 'Access denied. No token provided.'
//       });
//     }

//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.JWT_SECRET);
//     } catch (jwtError) {
//       if (jwtError.name === 'TokenExpiredError') {
//         return res.status(401).json({
//           success: false,
//           error: 'Token expired. Please refresh your token.',
//           code: 'TOKEN_EXPIRED'
//         });
//       }

//       if (jwtError.name === 'JsonWebTokenError') {
//         return res.status(401).json({
//           success: false,
//           error: 'Invalid token.',
//           code: 'TOKEN_INVALID'
//         });
//       }

//       throw jwtError;
//     }

//     if (decoded.role !== 'superadmin') {
//       if (req.school_id && decoded.school_id !== req.school_id) {
//         logger.warn(
//           `Tenant mismatch: jwt_school=${decoded.school_id} req_school=${req.school_id} user=${decoded.email}`
//         );
//         return res.status(403).json({
//           success: false,
//           error: 'Access denied. Token does not match current tenant.',
//           code: 'TENANT_MISMATCH'
//         });
//       }

//       if (!decoded.school_id) {
//         return res.status(403).json({
//           success: false,
//           error: 'Access denied. Token missing school context.',
//           code: 'MISSING_SCHOOL'
//         });
//       }
//     }

//     const whereClause = {
//       user_id: decoded.user_id,
//       is_active: true
//     };

//     if (decoded.role !== 'superadmin') {
//       whereClause.school_id = decoded.school_id;
//     } else {
//       whereClause.school_id = null;
//       whereClause.role = 'superadmin';
//     }

//     const user = await User.findOne({ where: whereClause });

//     if (!user) {
//       return res.status(401).json({
//         success: false,
//         error: 'User not found or account deactivated.',
//         code: 'USER_NOT_FOUND'
//       });
//     }

//     req.user = {
//       user_id: user.user_id,
//       school_id: user.school_id || null,
//       email: user.email,
//       first_name: user.first_name,
//       last_name: user.last_name,
//       role: user.role,
//       permissions: decoded.permissions || []
//     };

//     logger.info(`Authenticated: ${user.email} (${user.role}) school=${user.school_id || 'superadmin'}`);
//     return next();
//   } catch (error) {
//     logger.error('authenticateJWT unexpected error:', {
//       message: error.message,
//       stack: error.stack
//     });
//     return res.status(500).json({
//       success: false,
//       error: 'Authentication error. Please try again.'
//     });
//   }
// };

// // ============================================
// // AUTHENTICATE — SUPER ADMIN ONLY
// // ============================================
// const authenticateSuperAdmin = async (req, res, next) => {
//   try {
//     if (isPublicRoute(req)) {
//       return next();
//     }

//     const token = extractToken(req);

//     if (!token) {
//       return res.status(401).json({
//         success: false,
//         error: 'Access denied. No token provided.'
//       });
//     }

//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.JWT_SECRET);
//     } catch (jwtError) {
//       return res.status(401).json({
//         success: false,
//         error: jwtError.name === 'TokenExpiredError' ? 'Token expired.' : 'Invalid token.'
//       });
//     }

//     if (decoded.role !== 'superadmin') {
//       return res.status(403).json({
//         success: false,
//         error: 'Access denied. Super admin only.'
//       });
//     }

//     const user = await User.findOne({
//       where: { user_id: decoded.user_id, role: 'superadmin', is_active: true, school_id: null }
//     });

//     if (!user) {
//       return res.status(401).json({
//         success: false,
//         error: 'Super admin account not found or deactivated.'
//       });
//     }

//     req.user = {
//       user_id: user.user_id,
//       school_id: null,
//       email: user.email,
//       first_name: user.first_name,
//       last_name: user.last_name,
//       role: 'superadmin',
//       permissions: []
//     };

//     return next();
//   } catch (error) {
//     logger.error('authenticateSuperAdmin error:', error);
//     return res.status(500).json({
//       success: false,
//       error: 'Authentication error.'
//     });
//   }
// };

// // ============================================
// // OPTIONAL AUTH
// // ============================================
// const optionalAuth = async (req, res, next) => {
//   try {
//     const token = extractToken(req);

//     if (!token) {
//       req.user = null;
//       return next();
//     }

//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.JWT_SECRET);
//     } catch {
//       req.user = null;
//       return next();
//     }

//     const user = await User.findOne({
//       where: {
//         user_id: decoded.user_id,
//         is_active: true
//       }
//     });

//     req.user = user
//       ? {
//           user_id: user.user_id,
//           school_id: user.school_id || null,
//           email: user.email,
//           role: user.role,
//           permissions: decoded.permissions || []
//         }
//       : null;

//     return next();
//   } catch (error) {
//     logger.error('optionalAuth error:', error);
//     req.user = null;
//     return next();
//   }
// };

// // ============================================
// // EXPORTS
// // ============================================
// module.exports = authenticateJWT;
// module.exports.authenticateJWT = authenticateJWT;
// module.exports.authenticateSuperAdmin = authenticateSuperAdmin;
// module.exports.optionalAuth = optionalAuth;
// module.exports.isPublicRoute = isPublicRoute;

//src/middleware/auth.js - PRODUCTION READY
'use strict';

const jwt = require('jsonwebtoken');
const { User } = require('../models');
const logger = require('../utils/logger');

const PUBLIC_ROUTES = [
  '/api/auth/register-super-admin',
  '/api/auth/login-super-admin',
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/verify-email',
  '/api/auth/verify-otp',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/resend-verification',
  '/api/auth/refresh-token'
];

function isPublicRoute(req) {
  const path = req.originalUrl || req.url || '';
  return PUBLIC_ROUTES.some((route) => path.startsWith(route));
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.split(' ')[1];
}

function normalizeRole(role) {
  if (!role || typeof role !== 'string') return null;
  return role.trim().toLowerCase();
}

const authenticateJWT = async (req, res, next) => {
  try {
    if (isPublicRoute(req)) {
      return next();
    }

    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Access denied. No token provided.'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: 'Token expired. Please refresh your token.',
          code: 'TOKEN_EXPIRED'
        });
      }

      if (jwtError.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          error: 'Invalid token.',
          code: 'TOKEN_INVALID'
        });
      }

      throw jwtError;
    }

    const decodedRole = normalizeRole(decoded.role);
    const isSuperAdmin = decodedRole === 'super_admin';

    if (!isSuperAdmin) {
      const requestSchoolId =
        req.school?.school_id ||
        req.school_id ||
        req.tenant?.school_id ||
        req.params.school_id ||
        req.body.school_id ||
        req.query.school_id ||
        null;

      if (requestSchoolId && decoded.school_id !== requestSchoolId) {
        logger.warn(
          `Tenant mismatch: jwt_school=${decoded.school_id} req_school=${requestSchoolId} user=${decoded.email || 'unknown'}`
        );
        return res.status(403).json({
          success: false,
          error: 'Access denied. Token does not match current tenant.',
          code: 'TENANT_MISMATCH'
        });
      }

      if (!decoded.school_id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied. Token missing school context.',
          code: 'MISSING_SCHOOL'
        });
      }
    }

    const whereClause = {
      user_id: decoded.user_id,
      is_active: true
    };

    if (isSuperAdmin) {
      whereClause.school_id = null;
      whereClause.role = 'super_admin';
    } else {
      whereClause.school_id = decoded.school_id;
    }

    const user = await User.findOne({ where: whereClause });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User not found or account deactivated.',
        code: 'USER_NOT_FOUND'
      });
    }

    req.user = {
      user_id: user.user_id,
      school_id: user.school_id || null,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      permissions: decoded.permissions || []
    };

    logger.info(
      `Authenticated: ${user.email} (${user.role}) school=${user.school_id || 'global'}`
    );

    return next();
  } catch (error) {
    logger.error('authenticateJWT unexpected error:', {
      message: error.message,
      stack: error.stack
    });
    return res.status(500).json({
      success: false,
      error: 'Authentication error. Please try again.'
    });
  }
};

const authenticateSuperAdmin = async (req, res, next) => {
  try {
    if (isPublicRoute(req)) {
      return next();
    }

    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Access denied. No token provided.'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      return res.status(401).json({
        success: false,
        error: jwtError.name === 'TokenExpiredError' ? 'Token expired.' : 'Invalid token.'
      });
    }

    if (normalizeRole(decoded.role) !== 'super_admin') {
      return res.status(403).json({
        success: false,
        error: 'Access denied. Super admin only.'
      });
    }

    const user = await User.findOne({
      where: {
        user_id: decoded.user_id,
        role: 'super_admin',
        is_active: true,
        school_id: null
      }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Super admin account not found or deactivated.'
      });
    }

    req.user = {
      user_id: user.user_id,
      school_id: null,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      role: 'super_admin',
      permissions: decoded.permissions || []
    };

    return next();
  } catch (error) {
    logger.error('authenticateSuperAdmin error:', error);
    return res.status(500).json({
      success: false,
      error: 'Authentication error.'
    });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (!token) {
      req.user = null;
      return next();
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      req.user = null;
      return next();
    }

    const user = await User.findOne({
      where: {
        user_id: decoded.user_id,
        is_active: true
      }
    });

    req.user = user
      ? {
          user_id: user.user_id,
          school_id: user.school_id || null,
          email: user.email,
          role: user.role,
          permissions: decoded.permissions || []
        }
      : null;

    return next();
  } catch (error) {
    logger.error('optionalAuth error:', error);
    req.user = null;
    return next();
  }
};

module.exports = authenticateJWT;
module.exports.authenticateJWT = authenticateJWT;
module.exports.authenticateSuperAdmin = authenticateSuperAdmin;
module.exports.optionalAuth = optionalAuth;
module.exports.isPublicRoute = isPublicRoute;