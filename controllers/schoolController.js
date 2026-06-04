

'use strict';

const { School, User, sequelize } = require('../models');
const { Op } = require('sequelize');
const { getPlan } = require('../config/plans');
const { getRedisClient, delCache } = require('../config/redis');
const logger = require('../utils/logger');
const { generateSchoolCode, generateSubdomain } = require('../utils/helpers');
const bcrypt = require('bcryptjs');

const getPagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

const cacheSchool = async (school) => {
  try {
    const redis = getRedisClient();
    if (!redis || !school) return;
    await redis.setex(`school:${school.school_id}`, 300, JSON.stringify(school.toJSON()));
  } catch (err) {
    logger.warn('Redis cache set failed (non-fatal):', err.message);
  }
};

const invalidateSchoolCache = async (schoolId) => {
  try {
    await delCache(`school:${schoolId}`);
  } catch (err) {
    logger.warn('Redis cache delete failed (non-fatal):', err.message);
  }
};

const getCurrentSchool = async (req, res) => {
  try {
    const school = await School.findByPk(req.school_id);

    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    await cacheSchool(school);

    return res.json({
      success: true,
      data: school
    });
  } catch (error) {
    logger.error('getCurrentSchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateCurrentSchool = async (req, res) => {
  try {
    const allowedUpdates = [
      'school_name',
      'phone',
      'whatsapp_number',
      'address',
      'city',
      'state',
      'country',
      'pincode',
      'academic_year_start_month',
      'currency',
      'timezone',
      'language',
      'logo_url',
      'primary_color',
      'secondary_color'
    ];

    const updates = {};
    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ success: false, error: 'No valid fields to update' });
    }

    const school = await School.findByPk(req.school_id);
    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    await school.update(updates);
    await invalidateSchoolCache(school.school_id);

    return res.json({
      success: true,
      message: 'School updated successfully',
      data: school
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path || 'field';
      return res.status(409).json({
        success: false,
        error: `Duplicate value for ${field}`
      });
    }

    logger.error('updateCurrentSchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const getUsageStats = async (req, res) => {
  try {
    const school = req.school || await School.findByPk(req.school_id);

    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    const userCounts = await User.findAll({
      attributes: [
        'role',
        [sequelize.fn('COUNT', sequelize.col('user_id')), 'count']
      ],
      where: {
        school_id: req.school_id,
        is_active: true
      },
      group: ['role']
    });

    const roleMap = userCounts.reduce((acc, row) => {
      acc[row.role] = parseInt(row.get('count'), 10);
      return acc;
    }, {});

    const storageUsedGb = 0;
    const storageLimit = school.storage_limit_gb || 0;

    return res.json({
      success: true,
      data: {
        users: roleMap,
        total_students: roleMap.student || 0,
        total_teachers: roleMap.teacher || 0,
        total_parents: roleMap.parent || 0,
        total_staff:
          (roleMap.staff || 0) +
          (roleMap.accountant || 0) +
          (roleMap.librarian || 0) +
          (roleMap.receptionist || 0) +
          (roleMap.driver || 0),
        max_students: school.max_students,
        max_teachers: school.max_teachers,
        max_staff: school.max_staff,
        storage_used_gb: storageUsedGb,
        storage_limit_gb: storageLimit,
        storage_usage_percent: storageLimit > 0 ? Math.round((storageUsedGb / storageLimit) * 100) : 0,
        subscription_plan: school.subscription_plan,
        subscription_status: school.subscription_status,
        trial_ends_at: school.trial_ends_at,
        subscription_ends_at: school.subscription_ends_at
      }
    });
  } catch (error) {
    logger.error('getUsageStats error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const upgradePlan = async (req, res) => {
  try {
    const { plan_id, billing_cycle = 'monthly' } = req.body;
    const plan = getPlan(plan_id);

    if (!plan) {
      return res.status(400).json({ success: false, error: 'Invalid plan' });
    }

    if (plan.id === 'enterprise') {
      return res.status(400).json({
        success: false,
        error: 'Enterprise plan requires sales contact',
        contact: 'sales@yoursaas.com'
      });
    }

    const paymentService = require('../services/paymentService');
    const order = await paymentService.createSubscriptionOrder(
      req.school_id,
      plan_id,
      billing_cycle
    );

    return res.json({
      success: true,
      message: 'Payment order created',
      data: {
        order_id: order.id,
        amount: order.amount / 100,
        currency: order.currency,
        plan: plan_id,
        billing_cycle
      }
    });
  } catch (error) {
    logger.error('upgradePlan error:', error);
    return res.status(500).json({ success: false, error: 'Payment processing failed' });
  }
};

const createSchool = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const {
      school_name,
      email,
      phone,
      city,
      state,
      country = 'India',
      pincode,
      subscription_plan = 'basic',
      admin_first_name,
      admin_last_name,
      admin_email,
      admin_password,
      admin_mobile_number = null,
      max_students = 100,
      max_teachers = 20,
      max_staff = 20,
      storage_limit_gb = 5,
      trial_days = 30
    } = req.body;

    const required = {
      school_name,
      email,
      admin_first_name,
      admin_last_name,
      admin_email,
      admin_password
    };

    const missing = Object.entries(required)
      .filter(([, value]) => !value)
      .map(([key]) => key);

    if (missing.length) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: `Missing required fields: ${missing.join(', ')}`
      });
    }

    const existingSchool = await School.findOne({
      where: {
        [Op.or]: [
          { email },
          { subdomain: generateSubdomain(school_name) }
        ]
      },
      transaction
    });

    if (existingSchool) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        error: 'School email or subdomain already exists'
      });
    }

    const existingAdmin = await User.findOne({
      where: {
        email: admin_email
      },
      transaction
    });

    if (existingAdmin) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        error: 'Admin email already in use'
      });
    }

    const school_code = generateSchoolCode(school_name);
    const subdomain = generateSubdomain(school_name);
    const trial_ends_at = new Date(Date.now() + trial_days * 24 * 60 * 60 * 1000);

    const school = await School.create({
      school_code,
      school_name,
      subdomain,
      email,
      phone: phone || null,
      city: city || null,
      state: state || null,
      country,
      pincode: pincode || null,
      subscription_plan,
      subscription_status: 'trial',
      trial_ends_at,
      max_students,
      max_teachers,
      max_staff,
      storage_limit_gb,
      is_active: true,
      is_verified: false
    }, { transaction });

    const password_hash = await bcrypt.hash(admin_password, 10);

    const adminUser = await User.create({
      school_id: school.school_id,
      role: 'principal',
      first_name: admin_first_name,
      last_name: admin_last_name,
      email: admin_email,
      mobile_number: admin_mobile_number,
      username: null,
      password_hash,
      is_active: true,
      email_verified: false,
      mobile_verified: false
    }, { transaction });

    await transaction.commit();
    await invalidateSchoolCache(school.school_id);

    logger.info(`School created: ${school.school_name} (${school.school_id}) by ${req.user?.email || 'system'}`);

    return res.status(201).json({
      success: true,
      message: 'School created successfully',
      data: {
        school: {
          school_id: school.school_id,
          school_code: school.school_code,
          school_name: school.school_name,
          subdomain: school.subdomain,
          email: school.email,
          subscription_plan: school.subscription_plan,
          subscription_status: school.subscription_status,
          trial_ends_at: school.trial_ends_at
        },
        admin: {
          user_id: adminUser.user_id,
          email: adminUser.email,
          first_name: adminUser.first_name,
          last_name: adminUser.last_name,
          role: adminUser.role
        }
      }
    });
  } catch (error) {
    await transaction.rollback();

    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path || 'field';
      return res.status(409).json({
        success: false,
        error: `Duplicate value for ${field}. Please use a different value.`
      });
    }

    logger.error('createSchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const updateSchool = async (req, res) => {
  try {
    const school = await School.findByPk(req.params.id);

    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    const allowedUpdates = [
      'school_name',
      'email',
      'phone',
      'whatsapp_number',
      'address',
      'city',
      'state',
      'country',
      'pincode',
      'academic_year_start_month',
      'currency',
      'timezone',
      'language',
      'logo_url',
      'primary_color',
      'secondary_color',
      'custom_domain',
      'subscription_plan',
      'subscription_status',
      'trial_ends_at',
      'subscription_starts_at',
      'subscription_ends_at',
      'is_active',
      'is_verified',
      'max_students',
      'max_teachers',
      'max_staff',
      'storage_limit_gb'
    ];

    const updates = {};
    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ success: false, error: 'No valid fields to update' });
    }

    await school.update(updates);
    await invalidateSchoolCache(school.school_id);

    logger.info(`School updated: ${school.school_name} by ${req.user?.email || 'system'}`);

    return res.json({
      success: true,
      message: 'School updated successfully',
      data: school
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path || 'field';
      return res.status(409).json({
        success: false,
        error: `Duplicate value for ${field}`
      });
    }

    logger.error('updateSchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const listSchools = async (req, res) => {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const { status, plan, is_active, search } = req.query;

    const where = {};

    if (status) where.subscription_status = status;
    if (plan) where.subscription_plan = plan;
    if (is_active !== undefined) where.is_active = is_active === 'true';

    if (search) {
      where[Op.or] = [
        { school_name: { [Op.iLike]: `%${search}%` } },
        { school_code: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
        { subdomain: { [Op.iLike]: `%${search}%` } },
        { city: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows } = await School.findAndCountAll({
      where,
      limit,
      offset,
      order: [['created_at', 'DESC']]
    });

    return res.json({
      success: true,
      data: rows,
      pagination: {
        page,
        limit,
        total: count,
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    logger.error('listSchools error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const getSchool = async (req, res) => {
  try {
    const school = await School.findByPk(req.params.id);

    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    const userCounts = await User.findAll({
      attributes: [
        'role',
        [sequelize.fn('COUNT', sequelize.col('user_id')), 'count']
      ],
      where: {
        school_id: req.params.id,
        is_active: true
      },
      group: ['role']
    });

    const roles = userCounts.reduce((acc, row) => {
      acc[row.role] = parseInt(row.get('count'), 10);
      return acc;
    }, {});

    return res.json({
      success: true,
      data: {
        ...school.toJSON(),
        user_counts: roles
      }
    });
  } catch (error) {
    logger.error('getSchool error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

const toggleSchoolStatus = async (req, res) => {
  try {
    const school = await School.findByPk(req.params.id);

    if (!school) {
      return res.status(404).json({ success: false, error: 'School not found' });
    }

    const { action } = req.body;

    let updates = {};
    let message = '';

    if (action === 'activate') {
      updates = { is_active: true, subscription_status: 'active' };
      message = 'School activated';
    } else if (action === 'suspend') {
      updates = { is_active: false, subscription_status: 'suspended' };
      message = 'School suspended';
    } else if (action === 'cancel') {
      updates = { is_active: false, subscription_status: 'cancelled' };
      message = 'School cancelled';
    } else {
      updates = { is_active: !school.is_active };
      message = `School ${!school.is_active ? 'activated' : 'deactivated'}`;
    }

    await school.update(updates);
    await invalidateSchoolCache(school.school_id);

    return res.json({
      success: true,
      message,
      data: {
        school_id: school.school_id,
        school_name: school.school_name,
        is_active: school.is_active,
        subscription_status: school.subscription_status
      }
    });
  } catch (error) {
    logger.error('toggleSchoolStatus error:', error);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

module.exports = {
  getCurrentSchool,
  updateCurrentSchool,
  getUsageStats,
  upgradePlan,
  createSchool,
  updateSchool,
  listSchools,
  getSchool,
  toggleSchoolStatus
};