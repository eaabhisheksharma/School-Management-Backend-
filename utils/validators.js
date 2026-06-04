// utils/validators.js - FIXED (no duplicate Joi, modern syntax)
const helpers = require('./helpers');

/**
 * Complete Joi validation schemas for all endpoints.
 * Reusable across controllers.
 */
const schemas = {
  // ========== AUTH ==========
  login: {
    body: Joi.object({
      email: Joi.string()
        .email({ tlds: { allow: false } })
        .required()
        .messages({
          'string.email': 'Valid email required',
          'any.required': 'Email is required'
        }),
const Joi = require('joi');
      password: Joi.string()
        .min(6)
        .required()
        .messages({
          'string.min': 'Password must be at least 6 characters',
          'any.required': 'Password is required'
        })
    })
  },

  refreshToken: {
    body: Joi.object({
      refresh_token: Joi.string().required()
    })
  },

  // ========== SCHOOL REGISTRATION ==========
  schoolRegistration: {
    body: Joi.object({
      school_name: Joi.string()
        .min(2)
        .max(255)
        .trim()
        .required()
        .messages({
          'string.min': 'School name too short',
          'string.max': 'School name too long'
        }),
      email: Joi.string()
        .email()
        .required(),
      phone: Joi.string()
        .pattern(/^[6-9]\d{9}$/)
        .required()
        .messages({
          'string.pattern.base': 'Invalid Indian phone number (10 digits starting 6-9)'
        }),
      address: Joi.string().max(500).allow(''),
      subscription_plan: Joi.string()
        .valid('trial', 'basic', 'pro', 'enterprise')
        .default('trial')
    })
  },

  // ========== SCHOOL UPDATE ==========
  schoolUpdate: {
    body: Joi.object({
      school_name: Joi.string().min(2).max(255),
      phone: Joi.string().pattern(/^[6-9]\d{9}$/),
      primary_color: Joi.string().pattern(/^#[0-9A-F]{6}$/i),
      logo_url: Joi.string().uri().allow('')
    }).min(1)
  },

  // ========== STUDENT ==========
  studentCreate: {
    body: Joi.object({
      first_name: Joi.string().min(2).max(100).required(),
      last_name: Joi.string().min(2).max(100).required(),
      admission_number: Joi.string()
        .alphanum()
        .min(3)
        .max(50)
        .required(),
      email: Joi.string().email().allow(''),
      phone: Joi.string().pattern(/^[6-9]\d{9}$/),
      class_id: Joi.string().uuid().required(),
      section_id: Joi.string().uuid().allow(null),
      father_name: Joi.string().max(100),
      mother_name: Joi.string().max(100),
      date_of_birth: Joi.date().iso().max('2000-01-01'),  // ✅ FIXED: .iso()
      roll_number: Joi.string().max(20),
      blood_group: Joi.string().valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'),
      status: Joi.string().valid('active', 'promoted', 'transferred', 'dropped', 'alumni').default('active')
    })
  },

  studentUpdate: {
    body: Joi.object({
      phone: Joi.string().pattern(/^[6-9]\d{9}$/),
      father_name: Joi.string().max(100),
      status: Joi.string().valid('active', 'promoted', 'transferred', 'dropped', 'alumni')
    }).min(1)
  },

  // ========== TEACHER ==========
  teacherCreate: {
    body: Joi.object({
      employee_id: Joi.string().alphanum().min(3).max(50).required(),
      first_name: Joi.string().min(2).max(100).required(),
      last_name: Joi.string().min(2).max(100).required(),
      specialization: Joi.string().max(100),
      phone: Joi.string().pattern(/^[6-9]\d{9}$/)
    })
  },

  // ========== FEE ==========
  feeInvoiceCreate: {
    body: Joi.object({
      student_id: Joi.string().uuid().required(),
      total_amount: Joi.number().min(0).precision(2).required(),
      due_date: Joi.date().iso().min('now'),  // ✅ FIXED
      discount_amount: Joi.number().min(0).precision(2).default(0)
    })
  },

  upgradePlan: {
    body: Joi.object({
      plan_id: Joi.string().valid('basic', 'pro', 'enterprise').required(),
      billing_cycle: Joi.string().valid('monthly', 'annually').default('monthly')
    })
  },

  // ========== PAGINATION ==========
  pagination: {
    query: Joi.object({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20),
      search: Joi.string().trim().max(100),
      class_id: Joi.string().uuid(),
      status: Joi.string()
    })
  },

  // ========== ATTENDANCE ==========
  attendanceMark: {
    body: Joi.object({
      student_id: Joi.string().uuid().required(),
      status: Joi.string().valid('present', 'absent', 'late', 'half-day', 'leave').required(),
      attendance_date: Joi.date().iso(),  // ✅ FIXED
      remarks: Joi.string().max(500)
    })
  },

  // ========== UPLOAD ==========
  upload: {
    file: {
      mimetype: Joi.string().valid('image/jpeg', 'image/png', 'image/webp', 'application/pdf'),
      size: Joi.number().max(10485760) // 10MB
    }
  },

  // ========== UUID PARAM ==========
  uuidParam: {
    params: Joi.object({
      id: Joi.string().uuid().required()
    })
  }
};

/**
 * Custom validation helpers.
 */
const customValidators = {
  indianPhone: (value) => /^[6-9]\d{9}$/.test(value),
  hexColor: (value) => /^#[0-9A-F]{6}$/i.test(value)
};

module.exports = {
  schemas,
  customValidators
};
