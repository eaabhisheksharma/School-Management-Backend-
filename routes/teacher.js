// routes/teacher.js

const express = require('express');
const router = express.Router();
const { authorizeRoles } = require('../middleware/rbac');
const { Attendance, Student, User } = require('../models');
const logger = require('../utils/logger');

/**
 * Teacher Routes (Classroom operations).
 */

// Mark attendance for class/section (Today)
router.post('/attendance/mark', 
  authorizeRoles('teacher'),
  async (req, res) => {
    try {
      const { students, status = 'present', remarks } = req.body; // Array of student_ids
      
      if (!Array.isArray(students) || students.length === 0) {
        return res.status(400).json({ error: 'Students array required' });
      }

      const attendances = [];
      for (const studentId of students) {
        const attendance = await Attendance.create({
          school_id: req.school_id,
          student_id: studentId,
          class_id: req.body.class_id,
          section_id: req.body.section_id,
          attendance_date: new Date().toISOString().split('T')[0],
          status,
          remarks,
          marked_by_teacher_id: req.user.teacher_id // From JWT
        });
        attendances.push(attendance);
      }

      res.json({
        success: true,
        message: `Marked attendance for ${attendances.length} students`,
        data: attendances
      });
    } catch (error) {
      logger.error('Mark attendance error:', error);
      res.status(500).json({ error: 'Failed to mark attendance' });
    }
  }
);

// Get today's class attendance
router.get('/attendance/today', 
  authorizeRoles('teacher'),
  async (req, res) => {
    try {
      const { class_id, section_id } = req.query;
      
      const attendances = await Attendance.findAll({
        where: {
          school_id: req.school_id,
          attendance_date: new Date().toISOString().split('T')[0],
          class_id,
          section_id
        },
        include: [{
          model: Student,
          include: [{ model: User, as: 'User', attributes: ['first_name', 'last_name'] }]
        }]
      });

      res.json({
        success: true,
        data: attendances
      });
    } catch (error) {
      logger.error('Get attendance error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Get assigned classes (Teacher dashboard)
router.get('/classes', 
  authorizeRoles('teacher'),
  async (req, res) => {
    try {
      // TODO: Implement teacher-class assignments
      res.json({
        success: true,
        message: 'Teacher classes endpoint (implement assignments)',
        data: []
      });
    } catch (error) {
      logger.error('Get teacher classes error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
