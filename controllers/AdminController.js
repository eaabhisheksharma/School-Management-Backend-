//src/controllers/AdminController.js

'use strict';

// controllers/adminController.js
// Super Admin — full platform management
// Covers: users, activity logs, system settings, school verification

const { School, User, sequelize } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const bcrypt = require('bcryptjs');

// ─────────────────────────────────────────────
// HELPER: safe pagination params
// ─────────────────────────────────────────────
const getPagination = (query) => {
  const page  = Math.max(1, parseInt(query.page)  || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

const paginationMeta = (count, page, limit) => ({
  page,
  limit,
  total: count,
  pages: Math.ceil(count / limit)
});

// ─────────────────────────────────────────────
// PLATFORM STATS
// GET /api/super-admin/stats
// ─────────────────────────────────────────────
const getPlatformStats = async (req, res) => {
  try {
    const [
      totalSchools,
      activeSchools,
      trialSchools,
      suspendedSchools,
      cancelledSchools,
      totalUsers,
      totalStudents,
      totalTeachers,
      totalParents,
      recentSchools
    ] = await Promise.all([
      School.count(),
      School.count({ where: { subscription_status: 'active',    is_active: true  } }),
      School.count({ where: { subscription_status: 'trial',     is_active: true  } }),
      School.count({ where: { subscription_status: 'suspended'                   } }),
      School.count({ where: { subscription_status: 'cancelled'                   } }),
      User.count(),
      User.count({ where: { role: 'student' } }),
      User.count({ where: { role: 'teacher' } }),
      User.count({ where: { role: 'parent'  } }),
      // Schools created in last 30 days
      School.count({
        where: {
          created_at: { [Op.gte]: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        }
      })
    ]);

    return res.json({
      success: true,
      data: {
        schools: {
          total:     totalSchools,
          active:    activeSchools,
          trial:     trialSchools,
          suspended: suspendedSchools,
          cancelled: cancelledSchools,
          new_last_30_days: recentSchools
        },
        users: {
          total:    totalUsers,
          students: totalStudents,
          teachers: totalTeachers,
          parents:  totalParents
        }
      }
    });
  } catch (error) {
    logger.error('getPlatformStats error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// LIST ALL USERS (cross-school)
// GET /api/super-admin/users
// Query: page, limit, role, school_id, is_active, search
// ─────────────────────────────────────────────
const listAllUsers = async (req, res) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const { role, school_id, is_active, search } = req.query;

    const where = {};

    if (role)      where.role      = role;
    if (school_id) where.school_id = school_id;

    if (is_active !== undefined) {
      where.is_active = is_active === 'true';
    }

    if (search) {
      where[Op.or] = [
        { first_name:    { [Op.iLike]: `%${search}%` } },
        { last_name:     { [Op.iLike]: `%${search}%` } },
        { email:         { [Op.iLike]: `%${search}%` } },
        { mobile_number: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows: users } = await User.findAndCountAll({
      where,
      attributes: {
        exclude: ['password_hash', 'two_factor_secret']
      },
      limit,
      offset,
      order: [['created_at', 'DESC']]
    });

    return res.json({
      success: true,
      data: users,
      pagination: paginationMeta(count, page, limit)
    });
  } catch (error) {
    logger.error('listAllUsers error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// GET SINGLE USER
// GET /api/super-admin/users/:id
// ─────────────────────────────────────────────
const getUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password_hash', 'two_factor_secret'] }
    });

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    return res.json({ success: true, data: user });
  } catch (error) {
    logger.error('getUser error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// DEACTIVATE / ACTIVATE USER
// PATCH /api/super-admin/users/:id/status
// Body: { is_active: true|false }
// ─────────────────────────────────────────────
const toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    // Protect: cannot deactivate another superadmin
    if (user.role === 'super_admin' && user.user_id !== req.user.user_id) {
      return res.status(403).json({
        success: false,
        error: 'Cannot modify another super admin account'
      });
    }

    const newStatus = req.body.is_active !== undefined
      ? Boolean(req.body.is_active)
      : !user.is_active;

    await user.update({ is_active: newStatus });

    logger.info(`User ${user.email} status set to is_active=${newStatus} by ${req.user.email}`);

    return res.json({
      success: true,
      message: `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
      data: {
        user_id:   user.user_id,
        email:     user.email,
        role:      user.role,
        is_active: newStatus
      }
    });
  } catch (error) {
    logger.error('toggleUserStatus error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// RESET USER PASSWORD (admin force-reset)
// PATCH /api/super-admin/users/:id/reset-password
// Body: { new_password }
// ─────────────────────────────────────────────
const resetUserPassword = async (req, res) => {
  try {
    const { new_password } = req.body;

    if (!new_password || new_password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters'
      });
    }

    const user = await User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const password_hash = await bcrypt.hash(new_password, 12);

    await user.update({
      password_hash,
      password_changed_at: new Date()
    });

    logger.info(`Password reset for user ${user.email} by superadmin ${req.user.email}`);

    return res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    logger.error('resetUserPassword error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// LIST ACTIVITY LOGS (cross-school)
// GET /api/super-admin/activity-logs
// Query: page, limit, school_id, user_id, action, entity_type, from, to
// ─────────────────────────────────────────────
const getActivityLogs = async (req, res) => {
  try {
    // Raw query — activitylogs has no Sequelize model in the current setup
    const { page, limit, offset } = getPagination(req.query);
    const { school_id, user_id, action, entity_type, from, to } = req.query;

    const conditions = [];
    const replacements = [];

    if (school_id) {
      conditions.push(`school_id = $${replacements.length + 1}`);
      replacements.push(school_id);
    }
    if (user_id) {
      conditions.push(`user_id = $${replacements.length + 1}`);
      replacements.push(user_id);
    }
    if (action) {
      conditions.push(`action ILIKE $${replacements.length + 1}`);
      replacements.push(`%${action}%`);
    }
    if (entity_type) {
      conditions.push(`entity_type = $${replacements.length + 1}`);
      replacements.push(entity_type);
    }
    if (from) {
      conditions.push(`created_at >= $${replacements.length + 1}`);
      replacements.push(new Date(from));
    }
    if (to) {
      conditions.push(`created_at <= $${replacements.length + 1}`);
      replacements.push(new Date(to));
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const countResult = await sequelize.query(
      `SELECT COUNT(*) as total FROM activitylogs ${whereClause}`,
      { bind: replacements, type: sequelize.QueryTypes.SELECT }
    );

    const total = parseInt(countResult[0].total);

    replacements.push(limit, offset);
    const logs = await sequelize.query(
      `SELECT
         al.*,
         u.first_name, u.last_name, u.email, u.role
       FROM activitylogs al
       LEFT JOIN users u ON al.user_id = u.user_id
       ${whereClause}
       ORDER BY al.created_at DESC
       LIMIT $${replacements.length - 1} OFFSET $${replacements.length}`,
      { bind: replacements, type: sequelize.QueryTypes.SELECT }
    );

    return res.json({
      success: true,
      data: logs,
      pagination: paginationMeta(total, page, limit)
    });
  } catch (error) {
    logger.error('getActivityLogs error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// GET SYSTEM SETTINGS
// GET /api/super-admin/system-settings
// ─────────────────────────────────────────────
const getSystemSettings = async (req, res) => {
  try {
    const rows = await sequelize.query(
      `SELECT setting_key, setting_value, setting_type, updated_at
       FROM systemsettings
       ORDER BY setting_key ASC`,
      { type: sequelize.QueryTypes.SELECT }
    );

    // Convert to key-value map for convenience
    const settings = rows.reduce((acc, row) => {
      let value = row.setting_value;
      if (row.setting_type === 'boolean') value = value === 'true';
      if (row.setting_type === 'number')  value = Number(value);
      if (row.setting_type === 'json') {
        try { value = JSON.parse(value); } catch { /* keep as string */ }
      }
      acc[row.setting_key] = { value, type: row.setting_type, updated_at: row.updated_at };
      return acc;
    }, {});

    return res.json({ success: true, data: settings });
  } catch (error) {
    logger.error('getSystemSettings error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// UPSERT SYSTEM SETTING
// PUT /api/super-admin/system-settings/:key
// Body: { value, type }
// ─────────────────────────────────────────────
const upsertSystemSetting = async (req, res) => {
  try {
    const { key } = req.params;
    const { value, type = 'string' } = req.body;

    if (value === undefined) {
      return res.status(400).json({ success: false, error: 'value is required' });
    }

    const validTypes = ['string', 'boolean', 'number', 'json'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        error: `Invalid type. Must be one of: ${validTypes.join(', ')}`
      });
    }

    const stringValue = typeof value === 'object'
      ? JSON.stringify(value)
      : String(value);

    await sequelize.query(
      `INSERT INTO systemsettings (setting_key, setting_value, setting_type, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (setting_key)
       DO UPDATE SET
         setting_value = EXCLUDED.setting_value,
         setting_type  = EXCLUDED.setting_type,
         updated_at    = NOW()`,
      {
        bind: [key, stringValue, type],
        type: sequelize.QueryTypes.INSERT
      }
    );

    logger.info(`System setting "${key}" updated by ${req.user.email}`);

    return res.json({
      success: true,
      message: `Setting "${key}" saved`,
      data: { key, value, type }
    });
  } catch (error) {
    logger.error('upsertSystemSetting error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// DELETE SYSTEM SETTING
// DELETE /api/super-admin/system-settings/:key
// ─────────────────────────────────────────────
const deleteSystemSetting = async (req, res) => {
  try {
    const { key } = req.params;

    const [, meta] = await sequelize.query(
      `DELETE FROM systemsettings WHERE setting_key = $1`,
      { bind: [key], type: sequelize.QueryTypes.DELETE }
    );

    // meta.rowCount works on pg driver
    if (meta && meta.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Setting not found' });
    }

    logger.info(`System setting "${key}" deleted by ${req.user.email}`);

    return res.json({ success: true, message: `Setting "${key}" deleted` });
  } catch (error) {
    logger.error('deleteSystemSetting error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// VERIFY SCHOOL (mark is_verified = true)
// PATCH /api/super-admin/schools/:id/verify
// ─────────────────────────────────────────────
const verifySchool = async (req, res) => {
  try {
    const school = await School.findByPk(req.params.id);

    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    if (school.is_verified) {
      return res.status(400).json({ success: false, error: 'School is already verified' });
    }

    await school.update({ is_verified: true });

    logger.info(`School ${school.school_name} verified by ${req.user.email}`);

    return res.json({
      success: true,
      message: 'School verified successfully',
      data: { school_id: school.school_id, school_name: school.school_name, is_verified: true }
    });
  } catch (error) {
    logger.error('verifySchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// UPDATE SCHOOL SUBSCRIPTION (plan + status + limits)
// PATCH /api/super-admin/schools/:id/subscription
// Body: { subscription_plan, subscription_status, subscription_ends_at,
//         max_students, max_teachers, max_staff, storage_limit_gb }
// ─────────────────────────────────────────────
const updateSchoolSubscription = async (req, res) => {
  try {
    const school = await School.findByPk(req.params.id);

    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    const VALID_PLANS    = ['basic', 'standard', 'premium', 'enterprise'];
    const VALID_STATUSES = ['trial', 'active', 'suspended', 'cancelled'];

    const allowed = [
      'subscription_plan', 'subscription_status',
      'trial_ends_at', 'subscription_starts_at', 'subscription_ends_at',
      'max_students', 'max_teachers', 'max_staff', 'storage_limit_gb'
    ];

    const updates = {};
    allowed.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, error: 'No valid fields provided' });
    }

    if (updates.subscription_plan && !VALID_PLANS.includes(updates.subscription_plan)) {
      return res.status(400).json({
        success: false,
        error: `Invalid plan. Must be one of: ${VALID_PLANS.join(', ')}`
      });
    }

    if (updates.subscription_status && !VALID_STATUSES.includes(updates.subscription_status)) {
      return res.status(400).json({
        success: false,
        error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`
      });
    }

    await school.update(updates);

    logger.info(`School ${school.school_name} subscription updated by ${req.user.email}`, updates);

    return res.json({
      success: true,
      message: 'Subscription updated successfully',
      data: await School.findByPk(req.params.id)
    });
  } catch (error) {
    logger.error('updateSchoolSubscription error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// LIST USERS FOR A SPECIFIC SCHOOL
// GET /api/super-admin/schools/:id/users
// Query: page, limit, role, is_active
// ─────────────────────────────────────────────
const listSchoolUsers = async (req, res) => {
  try {
    const school = await School.findByPk(req.params.id);
    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    const { page, limit, offset } = getPagination(req.query);
    const where = { school_id: req.params.id };

    if (req.query.role)      where.role      = req.query.role;
    if (req.query.is_active !== undefined) {
      where.is_active = req.query.is_active === 'true';
    }

    const { count, rows: users } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password_hash', 'two_factor_secret'] },
      limit,
      offset,
      order: [['role', 'ASC'], ['first_name', 'ASC']]
    });

    return res.json({
      success: true,
      data: users,
      pagination: paginationMeta(count, page, limit)
    });
  } catch (error) {
    logger.error('listSchoolUsers error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

module.exports = {
  getPlatformStats,
  listAllUsers,
  getUser,
  toggleUserStatus,
  resetUserPassword,
  getActivityLogs,
  getSystemSettings,
  upsertSystemSetting,
  deleteSystemSetting,
  verifySchool,
  updateSchoolSubscription,
  listSchoolUsers
};