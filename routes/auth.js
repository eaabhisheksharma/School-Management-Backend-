// const express = require('express');
// const { login, registerSchool, refreshToken } = require('../controllers/authController');
// const { validate, schemas } = require('../middleware/validation');
// const { authRateLimit } = require('../middleware/rateLimit');

// const router = express.Router();

// router.post('/login', authRateLimit, validate(schemas.login), login);
// router.post('/register-school', validate(schemas.schoolRegistration), registerSchool);
// router.post('/refresh-token', authRateLimit, validate(schemas.refreshToken), refreshToken);

// module.exports = router;

// Code Change 






// // routes/auth.js - PRODUCTION READY
// 'use strict';

// const express = require('express');
// const router = express.Router();

// // Controller imports — all names match authController.js exports exactly
// const {
//   login,
//   registerSchool,
//   registerSuperAdmin,
//   refreshToken,
//   logout,
//   forgotPassword,
//   resetPassword,
//   changePassword,
//   getMe
// } = require('../controllers/authController');

// // Middleware imports
// const { validate, schemas } = require('../middleware/validation');
// const { authRateLimit }     = require('../middleware/rateLimit');
// const authenticateJWT       = require('../middleware/auth');

// // ============================================
// // STARTUP GUARD — catch undefined handlers early
// // (removes "requires a callback [object Undefined]" errors)
// // ============================================
// const requiredHandlers = {
//   login,
//   registerSchool,
//   registerSuperAdmin,
//   refreshToken,
//   logout,
//   forgotPassword,
//   resetPassword,
//   changePassword,
//   getMe
// };

// Object.entries(requiredHandlers).forEach(([name, fn]) => {
//   if (typeof fn !== 'function') {
//     throw new Error(
//       `[routes/auth.js] authController.${name} is undefined — check exports in authController.js`
//     );
//   }
// });

// if (typeof authenticateJWT !== 'function') {
//   throw new Error(
//     `[routes/auth.js] authenticateJWT is undefined — check default export in middleware/auth.js`
//   );
// }

// if (typeof authRateLimit !== 'function') {
//   throw new Error(
//     `[routes/auth.js] authRateLimit is undefined — check exports in middleware/rateLimit.js`
//   );
// }

// // ============================================
// // PUBLIC ROUTES (No Auth Required)
// // ============================================

// // Login — all roles (principal, teacher, student, parent, super_admin)
// router.post('/login',
//   authRateLimit,
//   validate(schemas.login),
//   login
// );

// // Register new school + principal account
// router.post('/register-school',
//   authRateLimit,
//   validate(schemas.schoolRegistration),
//   registerSchool
// );

// // Register super admin — one-time setup, protected by setup_key in body
// router.post('/register-super-admin',
//   authRateLimit,
//   validate(schemas.superAdminRegistration),
//   registerSuperAdmin
// );

// // Refresh access token using refresh token
// router.post('/refresh-token',
//   authRateLimit,
//   validate(schemas.refreshToken),
//   refreshToken
// );

// // Forgot password — sends reset link to email
// router.post('/forgot-password',
//   authRateLimit,
//   validate(schemas.forgotPassword),
//   forgotPassword
// );

// // Reset password — token comes from email link
// router.post('/reset-password/:token',
//   authRateLimit,
//   validate(schemas.resetPassword),
//   resetPassword
// );

// // ============================================
// // PROTECTED ROUTES (Auth Required)
// // ============================================

// // Get current logged-in user profile
// router.get('/me',
//   authenticateJWT,
//   getMe
// );

// // Logout — optionally blacklists token in Redis
// router.post('/logout',
//   authenticateJWT,
//   logout
// );

// // Change password when already logged in
// router.put('/change-password',
//   authenticateJWT,
//   validate(schemas.changePassword),
//   changePassword
// );

// module.exports = router;

//Program Change


// 'use strict';

// const express = require('express');
// const router = express.Router();

// const {
//   login,
//   registerSchool,
//   registerSuperAdmin,
//   refreshToken,
//   logout,
//   forgotPassword,
//   resetPassword,
//   changePassword,
//   getMe
// } = require('../controllers/authController');

// const { validate, schemas } = require('../middleware/validation');
// const { authRateLimit } = require('../middleware/rateLimit');
// const authenticateJWT = require('../middleware/auth');

// // ============================================
// // STARTUP GUARD
// // ============================================
// const requiredHandlers = {
//   login,
//   registerSchool,
//   registerSuperAdmin,
//   refreshToken,
//   logout,
//   forgotPassword,
//   resetPassword,
//   changePassword,
//   getMe
// };

// Object.entries(requiredHandlers).forEach(([name, fn]) => {
//   if (typeof fn !== 'function') {
//     throw new Error(
//       `[routes/auth.js] authController.${name} is undefined — check exports in authController.js`
//     );
//   }
// });

// if (typeof authenticateJWT !== 'function') {
//   throw new Error(
//     `[routes/auth.js] authenticateJWT is undefined — check default export in middleware/auth.js`
//   );
// }

// if (typeof authRateLimit !== 'function') {
//   throw new Error(
//     `[routes/auth.js] authRateLimit is undefined — check exports in middleware/rateLimit.js`
//   );
// }

// // ============================================
// // PUBLIC ROUTES
// // ============================================

// router.post(
//   '/login',
//   authRateLimit,
//   validate(schemas.login),
//   login
// );

// router.post(
//   '/register-school',
//   authRateLimit,
//   validate(schemas.schoolRegistration),
//   registerSchool
// );

// router.post(
//   '/register-super-admin',
//   authRateLimit,
//   validate(schemas.superAdminRegistration),
//   registerSuperAdmin
// );

// router.post(
//   '/refresh-token',
//   authRateLimit,
//   validate(schemas.refreshToken),
//   refreshToken
// );

// router.post(
//   '/forgot-password',
//   authRateLimit,
//   validate(schemas.forgotPassword),
//   forgotPassword
// );

// router.post(
//   '/reset-password/:token',
//   authRateLimit,
//   validate(schemas.resetPassword),
//   resetPassword
// );

// // ============================================
// // PROTECTED ROUTES
// // ============================================

// router.get(
//   '/me',
//   authenticateJWT,
//   getMe
// );

// router.post(
//   '/logout',
//   authenticateJWT,
//   logout
// );

// router.put(
//   '/change-password',
//   authenticateJWT,
//   validate(schemas.changePassword),
//   changePassword
// );

// module.exports = router;




// // program change 


// //src/routes/auth.js - PRODUCTION READY
// 'use strict';

// const express = require('express');
// const router = express.Router();

// const authController = require('../controllers/authController');
// const { validate, schemas } = require('../middleware/validation');
// const { authRateLimit } = require('../middleware/rateLimit');
// const authMiddleware = require('../middleware/auth');
// const { requireRole } = require('../middleware/rbac');

// const authenticateJWT =
//   typeof authMiddleware === 'function'
//     ? authMiddleware
//     : authMiddleware.authenticateJWT ||
//       authMiddleware.authenticate ||
//       authMiddleware.protect;

// const {
//   login,
//   registerSchool,
//   registerSuperAdmin,
//   refreshToken,
//   logout,
//   forgotPassword,
//   resetPassword,
//   changePassword,
//   getMe
// } = authController;

// // ============================================
// // STARTUP GUARD
// // ============================================
// const requiredHandlers = {
//   login,
//   registerSchool,
//   registerSuperAdmin,
//   refreshToken,
//   logout,
//   forgotPassword,
//   resetPassword,
//   changePassword,
//   getMe
// };

// Object.entries(requiredHandlers).forEach(([name, fn]) => {
//   if (typeof fn !== 'function') {
//     throw new Error(
//       `[routes/auth.js] authController.${name} is undefined — check exports in authController.js`
//     );
//   }
// });

// if (typeof authenticateJWT !== 'function') {
//   throw new Error(
//     '[routes/auth.js] authenticateJWT is undefined — check exports in middleware/auth.js'
//   );
// }

// if (typeof authRateLimit !== 'function') {
//   throw new Error(
//     '[routes/auth.js] authRateLimit is undefined — check exports in middleware/rateLimit.js'
//   );
// }

// if (typeof validate !== 'function') {
//   throw new Error(
//     '[routes/auth.js] validate is undefined — check exports in middleware/validation.js'
//   );
// }

// if (!schemas || typeof schemas !== 'object') {
//   throw new Error(
//     '[routes/auth.js] schemas is undefined — check exports in middleware/validation.js'
//   );
// }

// if (typeof requireRole !== 'function') {
//   throw new Error(
//     '[routes/auth.js] requireRole is undefined — check exports in middleware/rbac.js'
//   );
// }

// // ============================================
// // PUBLIC ROUTES
// // ============================================

// router.post(
//   '/login',
//   authRateLimit,
//   validate(schemas.login),
//   login
// );

// // Keep public only if controller allows bootstrap once.
// // Otherwise move this behind a secure setup flow.
// router.post(
//   '/register-super-admin',
//   authRateLimit,
//   validate(schemas.superAdminRegistration),
//   registerSuperAdmin
// );

// router.post(
//   '/refresh-token',
//   authRateLimit,
//   validate(schemas.refreshToken),
//   refreshToken
// );

// router.post(
//   '/forgot-password',
//   authRateLimit,
//   validate(schemas.forgotPassword),
//   forgotPassword
// );

// router.post(
//   '/reset-password/:token',
//   authRateLimit,
//   validate(schemas.resetPassword),
//   resetPassword
// );

// // ============================================
// // PROTECTED ROUTES
// // ============================================

// router.get(
//   '/me',
//   authenticateJWT,
//   getMe
// );

// router.post(
//   '/logout',
//   authenticateJWT,
//   logout
// );

// router.put(
//   '/change-password',
//   authenticateJWT,
//   validate(schemas.changePassword),
//   changePassword
// );

// // SUPER ADMIN ONLY: CREATE SCHOOL + PRINCIPAL
// router.post(
//   '/register-school',
//   authenticateJWT,
//   requireRole('superadmin'),
//   authRateLimit,
//   validate(schemas.schoolRegistration),
//   registerSchool
// );

// module.exports = router;


'use strict';

const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const { validate, schemas } = require('../middleware/validation');
const { authRateLimit } = require('../middleware/rateLimit');
const authMiddleware = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const authenticateJWT =
  typeof authMiddleware === 'function'
    ? authMiddleware
    : authMiddleware.authenticateJWT ||
      authMiddleware.authenticate ||
      authMiddleware.protect;

const {
  login,
  registerSchool,
  registerSuperAdmin,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe
} = authController;

const requiredHandlers = {
  login,
  registerSchool,
  registerSuperAdmin,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe
};

Object.entries(requiredHandlers).forEach(([name, fn]) => {
  if (typeof fn !== 'function') {
    throw new Error(
      `[routes/auth.js] authController.${name} is undefined — check exports in authController.js`
    );
  }
});

if (typeof authenticateJWT !== 'function') {
  throw new Error(
    '[routes/auth.js] authenticateJWT is undefined — check exports in middleware/auth.js'
  );
}

if (typeof authRateLimit !== 'function') {
  throw new Error(
    '[routes/auth.js] authRateLimit is undefined — check exports in middleware/rateLimit.js'
  );
}

if (typeof validate !== 'function') {
  throw new Error(
    '[routes/auth.js] validate is undefined — check exports in middleware/validation.js'
  );
}

if (!schemas || typeof schemas !== 'object') {
  throw new Error(
    '[routes/auth.js] schemas is undefined — check exports in middleware/validation.js'
  );
}

if (typeof requireRole !== 'function') {
  throw new Error(
    '[routes/auth.js] requireRole is undefined — check exports in middleware/rbac.js'
  );
}

router.post(
  '/login',
  authRateLimit,
  validate(schemas.login),
  login
);

router.post(
  '/register-super-admin',
  authRateLimit,
  validate(schemas.superAdminRegistration),
  registerSuperAdmin
);

router.post(
  '/refresh-token',
  authRateLimit,
  validate(schemas.refreshToken),
  refreshToken
);

router.post(
  '/forgot-password',
  authRateLimit,
  validate(schemas.forgotPassword),
  forgotPassword
);

router.post(
  '/reset-password/:token',
  authRateLimit,
  validate(schemas.resetPassword),
  resetPassword
);

router.get(
  '/me',
  authenticateJWT,
  getMe
);

router.post(
  '/logout',
  authenticateJWT,
  logout
);

router.put(
  '/change-password',
  authenticateJWT,
  validate(schemas.changePassword),
  changePassword
);

router.post(
  '/register-school',
  authenticateJWT,
  requireRole('super_admin'),
  authRateLimit,
  validate(schemas.schoolRegistration),
  registerSchool
);

module.exports = router;