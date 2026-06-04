// routes/notices.js

const express = require('express');
const router = express.Router();
const { authorizeRoles } = require('../middleware/rbac');
const logger = require('../utils/logger');

/**
 * Notices Routes (School announcements).
 */

// List notices (all roles)
router.get('/', async (req, res) => {
  try {
    // TODO: Implement notices model
    res.json({
      success: true,
      data: [
        {
          id: 'demo',
          title: 'Welcome to School Management System!',
          content: 'Your school is now live.',
          type: 'welcome'
        }
      ]
    });
  } catch (error) {
    logger.error('Notices error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
