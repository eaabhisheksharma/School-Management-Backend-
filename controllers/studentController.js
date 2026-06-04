'use strict';

const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const {
  Student,
  User,
  Class,
  Section,
  sequelize
} = require('../models');
const logger = require('../utils/logger');

const SALT_ROUNDS = 10;

const buildStudentUserPayload = async ({
  school_id,
  first_name,
  last_name,
  email,
  phone,
  admission_number
}) => {
  const tempPassword = admission_number;
  const password_hash = await bcrypt.hash(tempPassword, SALT_ROUNDS);

  return {
    school_id,
    email: email || `${admission_number}@student.local`,
    mobile_number: phone || null,
    username: null,
    password_hash,
    first_name,
    last_name,
    role: 'student',
    is_active: true,
    email_verified: false,
    mobile_verified: false
  };
};

/**
 * Principal: List students with filters and pagination.
 */
const listStudents = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      status = 'active'
    } = req.query;

    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const offset = (parsedPage - 1) * parsedLimit;

    const where = {
      school_id: req.school_id
    };

    if (status !== 'all') {
      where.status = status;
    }

    if (search) {
      where[Op.or] = [
        { admission_number: { [Op.iLike]: `%${search}%` } },
        { father_name: { [Op.iLike]: `%${search}%` } },
        { mother_name: { [Op.iLike]: `%${search}%` } },
        { guardian_name: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows } = await Student.findAndCountAll({
      where,
      limit: parsedLimit,
      offset,
      include: [
        {
          model: User,
          as: 'User',
          attributes: ['user_id', 'first_name', 'last_name', 'email', 'mobile_number']
        }
      ],
      order: [['admission_date', 'DESC']],
      distinct: true
    });

    return res.json({
      success: true,
      data: rows,
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total: count,
        pages: Math.ceil(count / parsedLimit)
      }
    });
  } catch (error) {
    logger.error('List students error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

/**
 * Principal: Create new student admission.
 */
const createStudent = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const {
      first_name,
      last_name,
      email,
      phone,
      admission_number,
      admission_date,
      date_of_birth,
      parent_user_id,
      father_name,
      mother_name,
      guardian_name,
      guardian_relation,
      parent_phone,
      guardian_email,
      blood_group,
      medical_conditions,
      emergency_contact_name,
      emergency_contact_phone
    } = req.body;

    if (!first_name || !last_name || !admission_number) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: first_name, last_name, admission_number'
      });
    }

    const existingStudent = await Student.findOne({
      where: {
        school_id: req.school_id,
        admission_number
      },
      transaction
    });

    if (existingStudent) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        error: 'Admission number already exists'
      });
    }

    if (email) {
      const existingEmail = await User.findOne({
        where: {
          school_id: req.school_id,
          email
        },
        transaction
      });

      if (existingEmail) {
        await transaction.rollback();
        return res.status(409).json({
          success: false,
          error: 'Email already in use'
        });
      }
    }

    const currentStudentCount = await User.count({
      where: {
        school_id: req.school_id,
        role: 'student',
        is_active: true
      },
      transaction
    });

    if (req.school && currentStudentCount >= req.school.max_students) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        error: 'Student limit reached. Upgrade your plan.',
        current: currentStudentCount,
        limit: req.school.max_students
      });
    }

    const userPayload = await buildStudentUserPayload({
      school_id: req.school_id,
      first_name,
      last_name,
      email,
      phone,
      admission_number
    });

    const user = await User.create(userPayload, { transaction });

    const student = await Student.create(
      {
        school_id: req.school_id,
        user_id: user.user_id,
        admission_number,
        admission_date: admission_date || new Date(),
        parent_user_id: parent_user_id || null,
        father_name: father_name || null,
        mother_name: mother_name || null,
        guardian_name: guardian_name || null,
        guardian_relation: guardian_relation || null,
        guardian_phone: parent_phone || phone || null,
        guardian_email: guardian_email || null,
        blood_group: blood_group || null,
        medical_conditions: medical_conditions || null,
        emergency_contact_name: emergency_contact_name || null,
        emergency_contact_phone: emergency_contact_phone || null,
        status: 'active'
      },
      { transaction }
    );

    await transaction.commit();

    return res.status(201).json({
      success: true,
      message: 'Student admitted successfully',
      data: {
        student_id: student.student_id,
        admission_number: student.admission_number,
        status: student.status,
        user: {
          user_id: user.user_id,
          first_name: user.first_name,
          last_name: user.last_name,
          email: user.email,
          mobile_number: user.mobile_number
        }
      },
      login_details: {
        email: user.email,
        temporary_password: admission_number
      }
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Create student error:', error);
    return res.status(500).json({ success: false, error: 'Admission failed' });
  }
};

/**
 * Get single student details.
 */
const getStudent = async (req, res) => {
  try {
    const student = await Student.findOne({
      where: {
        student_id: req.params.id,
        school_id: req.school_id
      },
      include: [
        {
          model: User,
          as: 'User',
          attributes: { exclude: ['password_hash', 'two_factor_secret'] }
        }
      ]
    });

    if (!student) {
      return res.status(404).json({ success: false, error: 'Student not found' });
    }

    return res.json({
      success: true,
      data: student
    });
  } catch (error) {
    logger.error('Get student error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

/**
 * Update student details.
 */
const updateStudent = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const student = await Student.findOne({
      where: {
        student_id: req.params.id,
        school_id: req.school_id
      },
      include: [
        {
          model: User,
          as: 'User'
        }
      ],
      transaction
    });

    if (!student) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Student not found' });
    }

    const studentFields = [
      'father_name',
      'mother_name',
      'guardian_name',
      'guardian_relation',
      'guardian_phone',
      'guardian_email',
      'blood_group',
      'medical_conditions',
      'emergency_contact_name',
      'emergency_contact_phone',
      'status'
    ];

    const userFields = [
      'first_name',
      'last_name',
      'email',
      'mobile_number',
      'address',
      'city',
      'state',
      'pincode'
    ];

    const studentUpdates = {};
    const userUpdates = {};

    studentFields.forEach((field) => {
      if (req.body[field] !== undefined) studentUpdates[field] = req.body[field];
    });

    userFields.forEach((field) => {
      if (req.body[field] !== undefined) userUpdates[field] = req.body[field];
    });

    if (Object.keys(studentUpdates).length > 0) {
      await student.update(studentUpdates, { transaction });
    }

    if (Object.keys(userUpdates).length > 0 && student.User) {
      await student.User.update(userUpdates, { transaction });
    }

    await transaction.commit();

    return res.json({
      success: true,
      message: 'Student updated successfully'
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Update student error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

/**
 * Promote student.
 */
const promoteStudent = async (req, res) => {
  try {
    const student = await Student.findOne({
      where: {
        student_id: req.params.id,
        school_id: req.school_id
      }
    });

    if (!student) {
      return res.status(404).json({ success: false, error: 'Student not found' });
    }

    await student.update({ status: 'active' });

    return res.json({
      success: true,
      message: 'Student promoted successfully'
    });
  } catch (error) {
    logger.error('Promote student error:', error);
    return res.status(500).json({ success: false, error: 'Promotion failed' });
  }
};

/**
 * Student: Get own profile.
 */
const getOwnProfile = async (req, res) => {
  try {
    const student = await Student.findOne({
      where: {
        user_id: req.user.user_id,
        school_id: req.school_id
      },
      include: [
        {
          model: User,
          as: 'User',
          attributes: ['user_id', 'first_name', 'last_name', 'email', 'mobile_number']
        }
      ]
    });

    if (!student) {
      return res.status(404).json({ success: false, error: 'Student profile not found' });
    }

    return res.json({
      success: true,
      data: student
    });
  } catch (error) {
    logger.error('Get own profile error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

/**
 * Bulk import students.
 */
const bulkImportStudents = async (req, res) => {
  try {
    const students = Array.isArray(req.body.students) ? req.body.students : [];

    if (!students.length) {
      return res.status(400).json({
        success: false,
        error: 'students array is required'
      });
    }

    const results = {
      success: 0,
      failed: 0,
      errors: []
    };

    for (const item of students) {
      try {
        if (!item.admission_number || !item.first_name || !item.last_name) {
          results.failed++;
          results.errors.push({
            admission_number: item.admission_number || null,
            error: 'Missing required fields'
          });
          continue;
        }

        const existing = await Student.findOne({
          where: {
            school_id: req.school_id,
            admission_number: item.admission_number
          }
        });

        if (existing) {
          results.failed++;
          results.errors.push({
            admission_number: item.admission_number,
            error: 'Admission number already exists'
          });
          continue;
        }

        const password_hash = await bcrypt.hash(item.admission_number, SALT_ROUNDS);

        const user = await User.create({
          school_id: req.school_id,
          email: item.email || `${item.admission_number}@student.local`,
          mobile_number: item.phone || null,
          password_hash,
          first_name: item.first_name,
          last_name: item.last_name,
          role: 'student',
          is_active: true,
          email_verified: false,
          mobile_verified: false
        });

        await Student.create({
          school_id: req.school_id,
          user_id: user.user_id,
          admission_number: item.admission_number,
          admission_date: item.admission_date || new Date(),
          father_name: item.father_name || null,
          mother_name: item.mother_name || null,
          guardian_phone: item.parent_phone || item.phone || null,
          status: 'active'
        });

        results.success++;
      } catch (err) {
        results.failed++;
        results.errors.push({
          admission_number: item.admission_number || null,
          error: err.message
        });
      }
    }

    return res.json({
      success: true,
      message: `Imported ${results.success} students, ${results.failed} failed`,
      results
    });
  } catch (error) {
    logger.error('Bulk import error:', error);
    return res.status(500).json({ success: false, error: 'Bulk import failed' });
  }
};

module.exports = {
  listStudents,
  createStudent,
  getStudent,
  updateStudent,
  promoteStudent,
  getOwnProfile,
  bulkImportStudents
};