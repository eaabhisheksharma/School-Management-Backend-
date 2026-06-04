// const express = require('express');
// const router = express.Router();
// const { authenticateJWT } = require('../middleware/auth');
// const { authorizeRoles, checkPermission } = require('../middleware/rbac');
// const schoolController = require('../controllers/schoolController');
// const studentController = require('../controllers/studentController');
// const { validate, schemas } = require('../middleware/validation');  // ✅ FIXED import

// // Apply auth to all routes
// router.use(authenticateJWT);

// // School routes (Principal)
// router.get('/school', authorizeRoles('principal'), schoolController.getCurrentSchool);
// router.put('/school', authorizeRoles('principal'), validate(schemas.schoolUpdate), schoolController.updateCurrentSchool);
// router.get('/school/usage', authorizeRoles('principal'), schoolController.getUsageStats);
// router.post('/school/upgrade', authorizeRoles('principal'), validate(schemas.upgradePlan), schoolController.upgradePlan);

// // Students routes (Principal)
// router.get('/students', authorizeRoles('principal'), validate(schemas.pagination), studentController.listStudents);
// router.post('/students', authorizeRoles('principal'), validate(schemas.studentCreate), studentController.createStudent);
// router.get('/students/:id', authorizeRoles('principal'), studentController.getStudent);
// router.put('/students/:id', authorizeRoles('principal'), validate(schemas.studentUpdate), studentController.updateStudent);
// router.post('/students/:id/promote', authorizeRoles('principal'), studentController.promoteStudent);

// // Bulk operations (with file upload)
// router.post('/students/bulk-import', authorizeRoles('principal'), studentController.bulkImportStudents);

// // ✅ FIXED: Remove duplicate/broken route
// // router.post('/students', validate(schemas.studentCreate), createStudent);  ← DELETED

// module.exports = router;  // ✅ Proper router export



//src/routes/principal.js
'use strict';

const express = require('express');
const router = express.Router();

// ── import auth — handles BOTH default and named export ──
const authMiddleware    = require('../middleware/auth');
const authenticateJWT   = typeof authMiddleware === 'function'
  ? authMiddleware
  : authMiddleware.authenticateJWT || authMiddleware.authenticate || authMiddleware.protect;

// ── import rbac ──
const { requireRole, isSameSchool } = require('../middleware/rbac');

// ── startup guard ──
if (typeof authenticateJWT !== 'function') {
  throw new Error('[principal.js] authenticateJWT is undefined — fix export in middleware/auth.js');
}
if (typeof requireRole !== 'function') {
  throw new Error('[principal.js] requireRole is undefined — fix export in middleware/rbac.js');
}

// ── apply to all routes in this file ──
// authenticateJWT is already applied in routes/index.js before mounting
router.use(requireRole('principal', 'super_admin'));
router.use(isSameSchool);

// ============================================
// PRINCIPAL ROUTES
// ============================================

const principalController = require('../controllers/principalController');

// Dashboard
router.get('/dashboard', principalController.getDashboard);

// School profile
router.get('/school',    principalController.getSchool);
router.put('/school',    principalController.updateSchool);

// Teachers management
router.get('/teachers',          principalController.getTeachers);
router.post('/teachers',         principalController.createTeacher);
router.get('/teachers/:id',      principalController.getTeacher);
router.put('/teachers/:id',      principalController.updateTeacher);
router.delete('/teachers/:id',   principalController.deleteTeacher);

// Students management
router.get('/students',          principalController.getStudents);
router.post('/students',         principalController.createStudent);
router.get('/students/:id',      principalController.getStudent);
router.put('/students/:id',      principalController.updateStudent);
router.delete('/students/:id',   principalController.deleteStudent);

// Classes & Sections
router.get('/classes',           principalController.getClasses);
router.post('/classes',          principalController.createClass);
router.get('/classes/:id',       principalController.getClass);
router.put('/classes/:id',       principalController.updateClass);
router.delete('/classes/:id',    principalController.deleteClass);

router.get('/sections',          principalController.getSections);
router.post('/sections',         principalController.createSection);
router.put('/sections/:id',      principalController.updateSection);
router.delete('/sections/:id',   principalController.deleteSection);

// Academic years
router.get('/academic-years',    principalController.getAcademicYears);
router.post('/academic-years',   principalController.createAcademicYear);
router.put('/academic-years/:id', principalController.updateAcademicYear);

// Notices
router.get('/notices',           principalController.getNotices);
router.post('/notices',          principalController.createNotice);
router.put('/notices/:id',       principalController.updateNotice);
router.delete('/notices/:id',    principalController.deleteNotice);

// Fee structures
router.get('/fee-structures',    principalController.getFeeStructures);
router.post('/fee-structures',   principalController.createFeeStructure);
router.put('/fee-structures/:id', principalController.updateFeeStructure);
router.delete('/fee-structures/:id', principalController.deleteFeeStructure);

module.exports = router;
