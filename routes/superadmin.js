'use strict';

const express = require('express');
const router = express.Router();

const { authorizeRoles } = require('../middleware/rbac');
const schoolController = require('../controllers/schoolController');
const adminController = require('../controllers/AdminController');
const logger = require('../utils/logger');

const requiredSchoolHandlers = {
  listSchools: schoolController.listSchools,
  getSchool: schoolController.getSchool,
  createSchool: schoolController.createSchool,
  updateSchool: schoolController.updateSchool,
  toggleSchoolStatus: schoolController.toggleSchoolStatus
};

const requiredAdminHandlers = {
  getPlatformStats: adminController.getPlatformStats,
  listAllUsers: adminController.listAllUsers,
  getUser: adminController.getUser,
  toggleUserStatus: adminController.toggleUserStatus,
  resetUserPassword: adminController.resetUserPassword,
  getActivityLogs: adminController.getActivityLogs,
  getSystemSettings: adminController.getSystemSettings,
  upsertSystemSetting: adminController.upsertSystemSetting,
  deleteSystemSetting: adminController.deleteSystemSetting,
  verifySchool: adminController.verifySchool,
  updateSchoolSubscription: adminController.updateSchoolSubscription,
  listSchoolUsers: adminController.listSchoolUsers
};

[requiredSchoolHandlers, requiredAdminHandlers].forEach((group) => {
  Object.entries(group).forEach(([name, fn]) => {
    if (typeof fn !== 'function') {
      throw new Error(`[superadmin.js] Handler "${name}" is not a function — check controllers`);
    }
  });
});

// All routes require schema-valid super_admin role
router.use(authorizeRoles('super_admin'));

// PLATFORM STATS
router.get('/stats', adminController.getPlatformStats);

// SCHOOL MANAGEMENT
router.get('/schools', schoolController.listSchools);
router.post('/schools', schoolController.createSchool);
router.get('/schools/:id', schoolController.getSchool);
router.patch('/schools/:id', schoolController.updateSchool);
router.patch('/schools/:id/status', schoolController.toggleSchoolStatus);
router.patch('/schools/:id/verify', adminController.verifySchool);
router.patch('/schools/:id/subscription', adminController.updateSchoolSubscription);
router.get('/schools/:id/users', adminController.listSchoolUsers);

// USER MANAGEMENT
router.get('/users', adminController.listAllUsers);
router.get('/users/:id', adminController.getUser);
router.patch('/users/:id/status', adminController.toggleUserStatus);
router.patch('/users/:id/reset-password', adminController.resetUserPassword);

// ACTIVITY LOGS
router.get('/activity-logs', adminController.getActivityLogs);

// SYSTEM SETTINGS
router.get('/system-settings', adminController.getSystemSettings);
router.put('/system-settings/:key', adminController.upsertSystemSetting);
router.delete('/system-settings/:key', adminController.deleteSystemSetting);

module.exports = router;