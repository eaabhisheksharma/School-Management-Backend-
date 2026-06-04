//src/routes/school.js
'use strict';

const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/auth');
const authenticateJWT =
  typeof authMiddleware === 'function'
    ? authMiddleware
    : authMiddleware.authenticateJWT || authMiddleware.authenticate || authMiddleware.protect;

const { requireRole, isSameSchool } = require('../middleware/rbac');
const schoolController = require('../controllers/schoolController');

if (typeof authenticateJWT !== 'function') {
  throw new Error('[school.js] authenticateJWT is undefined');
}
if (typeof requireRole !== 'function') {
  throw new Error('[school.js] requireRole is undefined');
}

const requiredHandlers = {
  getCurrentSchool: schoolController.getCurrentSchool,
  updateCurrentSchool: schoolController.updateCurrentSchool,
  getUsageStats: schoolController.getUsageStats,
  upgradePlan: schoolController.upgradePlan
};

Object.entries(requiredHandlers).forEach(([name, fn]) => {
  if (typeof fn !== 'function') {
    throw new Error(`[school.js] schoolController.${name} is undefined`);
  }
});

router.use(isSameSchool);

router.get('/current', requireRole('principal', 'teacher', 'super_admin'), schoolController.getCurrentSchool);
router.put('/current', requireRole('principal', 'super_admin'), schoolController.updateCurrentSchool);
router.get('/usage-stats', requireRole('principal', 'super_admin'), schoolController.getUsageStats);
router.post('/upgrade-plan', requireRole('principal', 'super_admin'), schoolController.upgradePlan);

module.exports = router;