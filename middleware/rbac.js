// // middleware/rbac.js - PRODUCTION READY
// 'use strict';

// const { PERMISSIONS } = require('../config/permissions');
// const logger = require('../utils/logger');

// // ============================================
// // ROLE HIERARCHY
// // Higher index = more authority
// // ============================================
// const ROLE_HIERARCHY = {
//   superadmin: 5,
//   principal:   4,
//   teacher:     3,
//   parent:      2,
//   student:     1
// };

// // ============================================
// // AUTHORIZE ROLES
// // Usage: authorizeRoles('principal', 'teacher')
// // ============================================
// const authorizeRoles = (...allowedRoles) => {
//   return (req, res, next) => {
//     if (!req.user) {
//       return res.status(401).json({
//         success: false,
//         error: 'Not authenticated'
//       });
//     }

//     if (!allowedRoles.includes(req.user.role)) {
//       logger.warn(`Role denied: user=${req.user.email} role=${req.user.role} required=${allowedRoles.join(',')}`);
//       return res.status(403).json({
//         success: false,
//         error: `Access denied. Required role: ${allowedRoles.join(', ')}`,
//         your_role: req.user.role
//       });
//     }

//     next();
//   };
// };

// // ============================================
// // REQUIRE ROLE (alias — used in principal.js, student.js, teacher.js)
// // Usage: requireRole('principal')
// // ============================================
// const requireRole = (...allowedRoles) => authorizeRoles(...allowedRoles);

// // ============================================
// // CHECK PERMISSION
// // Usage: checkPermission('manage_students')
// // ============================================
// const checkPermission = (permission) => {
//   return (req, res, next) => {
//     if (!req.user) {
//       return res.status(401).json({
//         success: false,
//         error: 'Not authenticated'
//       });
//     }

//     const allowedRoles = PERMISSIONS[permission];

//     if (!allowedRoles) {
//       logger.error(`Unknown permission key: "${permission}" — check config/permissions.js`);
//       return res.status(500).json({
//         success: false,
//         error: `Server misconfiguration: unknown permission "${permission}"`
//       });
//     }

//     if (!allowedRoles.includes(req.user.role)) {
//       logger.warn(`Permission denied: user=${req.user.email} role=${req.user.role} permission=${permission}`);
//       return res.status(403).json({
//         success: false,
//         error: `Permission denied: ${permission}`,
//         your_role: req.user.role,
//         required_roles: allowedRoles
//       });
//     }

//     next();
//   };
// };

// // ============================================
// // REQUIRE MIN ROLE (hierarchy-based)
// // Usage: requireMinRole('teacher')
// // Allows teacher AND above (principal, superadmin)
// // ============================================
// const requireMinRole = (minRole) => {
//   return (req, res, next) => {
//     if (!req.user) {
//       return res.status(401).json({
//         success: false,
//         error: 'Not authenticated'
//       });
//     }

//     const userLevel    = ROLE_HIERARCHY[req.user.role] ?? 0;
//     const requiredLevel = ROLE_HIERARCHY[minRole] ?? 0;

//     if (userLevel < requiredLevel) {
//       logger.warn(`Hierarchy denied: user=${req.user.email} level=${userLevel} required=${requiredLevel}`);
//       return res.status(403).json({
//         success: false,
//         error: `Access denied. Minimum required role: ${minRole}`,
//         your_role: req.user.role
//       });
//     }

//     next();
//   };
// };

// // ============================================
// // IS SAME SCHOOL (Tenant isolation check)
// // Prevents cross-school data access
// // Usage: router.get('/students', authenticateJWT, isSameSchool, ...)
// // ============================================
// const isSameSchool = (req, res, next) => {
//   if (!req.user) {
//     return res.status(401).json({
//       success: false,
//       error: 'Not authenticated'
//     });
//   }

//   // Super admin can access all schools
//   if (req.user.role === 'superadmin') {
//     return next();
//   }

//   // school_id from JWT must match school_id from tenant middleware
//   const jwtSchoolId    = req.user.school_id;
//   const tenantSchoolId = req.school?.school_id;

//   if (!jwtSchoolId || !tenantSchoolId || jwtSchoolId !== tenantSchoolId) {
//     logger.warn(
//       `Cross-school access blocked: user=${req.user.email} jwt_school=${jwtSchoolId} tenant_school=${tenantSchoolId}`
//     );
//     return res.status(403).json({
//       success: false,
//       error: 'Access denied: school mismatch'
//     });
//   }

//   next();
// };

// // ============================================
// // IS OWNER OR ROLE
// // Usage: isOwnerOrRole('principal', 'teacher') — allows owner of resource OR those roles
// // Requires req.resourceOwnerId to be set by the route handler before this middleware
// // ============================================
// const isOwnerOrRole = (...allowedRoles) => {
//   return (req, res, next) => {
//     if (!req.user) {
//       return res.status(401).json({
//         success: false,
//         error: 'Not authenticated'
//       });
//     }

//     // Allow if user has the required role
//     if (allowedRoles.includes(req.user.role)) {
//       return next();
//     }

//     // Allow if user is the resource owner
//     if (req.resourceOwnerId && req.resourceOwnerId === req.user.user_id) {
//       return next();
//     }

//     logger.warn(`Owner/role check failed: user=${req.user.email} role=${req.user.role}`);
//     return res.status(403).json({
//       success: false,
//       error: 'Access denied: insufficient permissions'
//     });
//   };
// };

// // ============================================
// // SUPER ADMIN ONLY (shorthand)
// // ============================================
// const superAdminOnly = authorizeRoles('superadmin');

// // ============================================
// // PRINCIPAL OR ABOVE (shorthand)
// // ============================================
// const principalOrAbove = requireMinRole('principal');

// // ============================================
// // TEACHER OR ABOVE (shorthand)
// // ============================================
// const teacherOrAbove = requireMinRole('teacher');

// // ============================================
// // EXPORTS
// // ============================================
// module.exports = {
//   authorizeRoles,     // explicit role list
//   requireRole,        // alias for authorizeRoles — used in principal.js, student.js
//   checkPermission,    // permission key from config/permissions.js
//   requireMinRole,     // hierarchy-based minimum role
//   isSameSchool,       // tenant isolation guard
//   isOwnerOrRole,      // resource owner OR role check
//   superAdminOnly,     // shorthand
//   principalOrAbove,   // shorthand
//   teacherOrAbove,     // shorthand
//   ROLE_HIERARCHY      // exported for use in other files if needed
// };



//src/middleware/rbac.js - PRODUCTION READY
'use strict';

const { PERMISSIONS } = require('../config/permissions');
const logger = require('../utils/logger');

// ============================================
// ROLE HIERARCHY
// Higher number = more authority
// Must match schema user_role enum
// ============================================
const ROLE_HIERARCHY = {
  super_admin: 10,
  school_admin: 9,
  principal: 8,
  teacher: 7,
  accountant: 6,
  librarian: 5,
  receptionist: 4,
  staff: 3,
  parent: 2,
  student: 1,
  driver: 1
};

// Normalize role strings safely
const normalizeRole = (role) => {
  if (!role || typeof role !== 'string') return null;
  return role.trim().toLowerCase();
};

// ============================================
// AUTHORIZE ROLES
// Usage: authorizeRoles('principal', 'teacher')
// ============================================
const authorizeRoles = (...allowedRoles) => {
  const normalizedAllowedRoles = allowedRoles.map(normalizeRole).filter(Boolean);

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const userRole = normalizeRole(req.user.role);

    if (!normalizedAllowedRoles.includes(userRole)) {
      logger.warn(
        `Role denied: user=${req.user.email || 'unknown'} role=${userRole} required=${normalizedAllowedRoles.join(',')}`
      );
      return res.status(403).json({
        success: false,
        error: `Access denied. Required role: ${normalizedAllowedRoles.join(', ')}`,
        your_role: userRole
      });
    }

    next();
  };
};

// ============================================
// REQUIRE ROLE
// ============================================
const requireRole = (...allowedRoles) => authorizeRoles(...allowedRoles);

// ============================================
// CHECK PERMISSION
// Usage: checkPermission('manage_students')
// PERMISSIONS[permission] should contain schema-valid role names
// ============================================
const checkPermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const allowedRoles = PERMISSIONS[permission];

    if (!allowedRoles || !Array.isArray(allowedRoles)) {
      logger.error(`Unknown permission key: "${permission}"`);
      return res.status(500).json({
        success: false,
        error: `Server misconfiguration: unknown permission "${permission}"`
      });
    }

    const normalizedAllowedRoles = allowedRoles.map(normalizeRole).filter(Boolean);
    const userRole = normalizeRole(req.user.role);

    if (!normalizedAllowedRoles.includes(userRole)) {
      logger.warn(
        `Permission denied: user=${req.user.email || 'unknown'} role=${userRole} permission=${permission}`
      );
      return res.status(403).json({
        success: false,
        error: `Permission denied: ${permission}`,
        your_role: userRole,
        required_roles: normalizedAllowedRoles
      });
    }

    next();
  };
};

// ============================================
// REQUIRE MIN ROLE
// Usage: requireMinRole('teacher')
// ============================================
const requireMinRole = (minRole) => {
  const normalizedMinRole = normalizeRole(minRole);

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const userRole = normalizeRole(req.user.role);
    const userLevel = ROLE_HIERARCHY[userRole] ?? 0;
    const requiredLevel = ROLE_HIERARCHY[normalizedMinRole] ?? 0;

    if (!requiredLevel) {
      logger.error(`Unknown minRole passed to requireMinRole: "${minRole}"`);
      return res.status(500).json({
        success: false,
        error: `Server misconfiguration: unknown role "${minRole}"`
      });
    }

    if (userLevel < requiredLevel) {
      logger.warn(
        `Hierarchy denied: user=${req.user.email || 'unknown'} role=${userRole} level=${userLevel} required=${requiredLevel}`
      );
      return res.status(403).json({
        success: false,
        error: `Access denied. Minimum required role: ${normalizedMinRole}`,
        your_role: userRole
      });
    }

    next();
  };
};

// ============================================
// IS SAME SCHOOL
// Prevent cross-school access
// super_admin can access all
// ============================================
const isSameSchool = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Not authenticated'
    });
  }

  const userRole = normalizeRole(req.user.role);

  if (userRole === 'super_admin') {
    return next();
  }

  const jwtSchoolId = req.user.school_id || null;
  const tenantSchoolId =
    req.school?.school_id ||
    req.tenant?.school_id ||
    req.params.school_id ||
    req.body.school_id ||
    req.query.school_id ||
    null;

  if (!jwtSchoolId || !tenantSchoolId || jwtSchoolId !== tenantSchoolId) {
    logger.warn(
      `Cross-school access blocked: user=${req.user.email || 'unknown'} jwt_school=${jwtSchoolId} tenant_school=${tenantSchoolId}`
    );
    return res.status(403).json({
      success: false,
      error: 'Access denied: school mismatch'
    });
  }

  next();
};

// ============================================
// IS OWNER OR ROLE
// ============================================
const isOwnerOrRole = (...allowedRoles) => {
  const normalizedAllowedRoles = allowedRoles.map(normalizeRole).filter(Boolean);

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const userRole = normalizeRole(req.user.role);

    if (normalizedAllowedRoles.includes(userRole)) {
      return next();
    }

    if (req.resourceOwnerId && req.resourceOwnerId === req.user.user_id) {
      return next();
    }

    logger.warn(
      `Owner/role check failed: user=${req.user.email || 'unknown'} role=${userRole}`
    );
    return res.status(403).json({
      success: false,
      error: 'Access denied: insufficient permissions'
    });
  };
};

// ============================================
// SHORTHANDS
// ============================================
const superAdminOnly = authorizeRoles('super_admin');
const schoolAdminOrAbove = authorizeRoles('super_admin', 'school_admin');
const principalOrAbove = requireMinRole('principal');
const teacherOrAbove = requireMinRole('teacher');

module.exports = {
  authorizeRoles,
  requireRole,
  checkPermission,
  requireMinRole,
  isSameSchool,
  isOwnerOrRole,
  superAdminOnly,
  schoolAdminOrAbove,
  principalOrAbove,
  teacherOrAbove,
  ROLE_HIERARCHY
};