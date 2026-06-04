// routes/parent.js

const express = require('express');
const router = express.Router();
const { authorizeRoles } = require('../middleware/rbac');
const { Student, User, Attendance, FeeInvoice } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');

/**
 * Parent Routes (Child monitoring).
 */

// Get child's profile and stats
router.get('/child/:studentId', 
  authorizeRoles('parent'),
  async (req, res) => {
    try {
      const student = await Student.findOne({
        where: {
          student_id: req.params.studentId,
          school_id: req.school_id
        },
        include: [{
          model: User,
          as: 'User',
          attributes: ['first_name', 'last_name', 'email']
        }]
      });

      if (!student) {
        return res.status(404).json({ error: 'Child not found' });
      }

      res.json({
        success: true,
        data: student
      });
    } catch (error) {
      logger.error('Parent child profile error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Child attendance (last 30 days)
router.get('/child/:studentId/attendance', 
  authorizeRoles('parent'),
  async (req, res) => {
    try {
      const attendances = await Attendance.findAll({
        where: {
          student_id: req.params.studentId,
          school_id: req.school_id,
          attendance_date: {
            [Op.gte]: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
          }
        },
        order: [['attendance_date', 'DESC']]
      });

      res.json({
        success: true,
        data: attendances
      });
    } catch (error) {
      logger.error('Parent attendance error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Child fee invoices
router.get('/child/:studentId/fees', 
  authorizeRoles('parent'),
  async (req, res) => {
    try {
      const invoices = await FeeInvoice.findAll({
        where: {
          student_id: req.params.studentId,
          school_id: req.school_id
        },
        order: [['due_date', 'DESC']]
      });

      res.json({
        success: true,
        data: invoices
      });
    } catch (error) {
      logger.error('Parent fees error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
