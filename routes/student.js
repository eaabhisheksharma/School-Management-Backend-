// const express = require('express');
// const router = express.Router();
// const { authenticateJWT } = require('../middleware/auth');
// const { authorizeRoles } = require('../middleware/rbac');
// const studentController = require('../controllers/studentController');
// const { validate, schemas } = require('../middleware/validation');

// // Apply auth to all routes
// router.use(authenticateJWT);

// // Student routes
// router.get('/profile', authorizeRoles('student'), studentController.getOwnProfile);

// module.exports = router;

'use strict';

const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/auth');
const authenticateJWT =
  typeof authMiddleware === 'function'
    ? authMiddleware
    : authMiddleware.authenticateJWT || authMiddleware.authenticate || authMiddleware.protect;

const { requireRole, isSameSchool } = require('../middleware/rbac');

if (typeof authenticateJWT !== 'function') {
  throw new Error('[student.js] authenticateJWT is undefined — fix export in middleware/auth.js');
}
if (typeof requireRole !== 'function') {
  throw new Error('[student.js] requireRole is undefined — fix export in middleware/rbac.js');
}

const studentController = require('../controllers/studentController');

const requiredHandlers = {
  listStudents: studentController.listStudents,
  createStudent: studentController.createStudent,
  getStudent: studentController.getStudent,
  updateStudent: studentController.updateStudent,
  promoteStudent: studentController.promoteStudent,
  getOwnProfile: studentController.getOwnProfile,
  bulkImportStudents: studentController.bulkImportStudents
};

Object.entries(requiredHandlers).forEach(([name, fn]) => {
  if (typeof fn !== 'function') {
    throw new Error(`[student.js] studentController.${name} is undefined — check exports in controllers/studentController.js`);
  }
});

// Auth is applied at app.js mount level

// Student self routes
router.get('/me', requireRole('student'), isSameSchool, studentController.getOwnProfile);

// Admin / Teacher / Super Admin routes
router.get('/', requireRole('principal', 'school_admin', 'teacher', 'super_admin'), isSameSchool, studentController.listStudents);
router.post('/', requireRole('principal', 'school_admin', 'super_admin'), isSameSchool, studentController.createStudent);
router.post('/bulk-import', requireRole('principal', 'school_admin', 'super_admin'), isSameSchool, studentController.bulkImportStudents);
router.get('/:id', requireRole('principal', 'school_admin', 'teacher', 'student', 'super_admin'), isSameSchool, studentController.getStudent);
router.patch('/:id', requireRole('principal', 'school_admin', 'super_admin'), isSameSchool, studentController.updateStudent);
router.post('/:id/promote', requireRole('principal', 'school_admin', 'super_admin'), isSameSchool, studentController.promoteStudent);

module.exports = router;