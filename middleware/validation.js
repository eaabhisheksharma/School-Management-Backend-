// // middleware/validation.js - FIXED Joi v17+ (no isoDate)
// const Joi = require('joi');
// const logger = require('../utils/logger');

// /**
//  * Generic Joi validation middleware.
//  * Supports nested objects and arrays.
//  */
// const validate = (schema, options = {}) => {
//   return (req, res, next) => {
//     const { body, query, params } = req;

//     // Validate request data based on schema keys
//     const { error } = Joi.object(schema).validate(
//       { body, query, params },
//       {
//         abortEarly: false, // report all errors
//         stripUnknown: true,
//         ...options
//       }
//     );

//     if (error) {
//       const validationErrors = error.details.map(detail => ({
//         field: detail.path.join('.'),
//         message: detail.message.replace(/['"]/g, ''),
//         value: detail.context?.value || 'unknown'
//       }));

//       logger.warn('Validation failed:', {
//         ip: req.ip,
//         path: req.path,
//         errors: validationErrors.slice(0, 5) // log first 5
//       });

//       return res.status(422).json({
//         error: 'Validation failed',
//         details: validationErrors
//       });
//     }

//     // Add validated data to request
//     req.validated = {
//       body: body,
//       query: query,
//       params: params
//     };

//     next();
//   };
// };

// /**
//  * Common validation schemas - FIXED for Joi v17+
//  */
// const schemas = {
//   // Auth
//   login: {
//     body: Joi.object({
//       email: Joi.string().email().required(),
//       password: Joi.string().min(6).required()
//     })
//   },

//   refreshToken: {
//     body: Joi.object({
//       refresh_token: Joi.string().required()
//     })
//   },

//   schoolRegistration: {
//     body: Joi.object({
//       school_name: Joi.string().min(2).max(255).required(),
//       email: Joi.string().email().required(),
//       phone: Joi.string().pattern(/^[6-9]\d{9}$/).required(),
//       subscription_plan: Joi.string().valid('trial', 'basic', 'pro').default('trial')
//     })
//   },

//   // School updates
//   schoolUpdate: {
//     body: Joi.object({
//       school_name: Joi.string().min(2).max(255),
//       phone: Joi.string().pattern(/^[6-9]\d{9}$/),
//       address: Joi.string().max(500),
//       primary_color: Joi.string().pattern(/^#[0-9A-F]{6}$/i)
//     }).min(1) // At least one field
//   },

//   // Student creation - ✅ FIXED DATE
//   studentCreate: {
//     body: Joi.object({
//       first_name: Joi.string().min(2).max(100).required(),
//       last_name: Joi.string().min(2).max(100).required(),
//       email: Joi.string().email(),
//       phone: Joi.string().pattern(/^[6-9]\d{9}$/),
//       admission_number: Joi.string().alphanum().min(3).max(50).required(),
//       class_id: Joi.string().uuid().required(),
//       section_id: Joi.string().uuid().allow(null),
//       father_name: Joi.string().max(100),
//       mother_name: Joi.string().max(100),
//       date_of_birth: Joi.date().iso(),
//       roll_number: Joi.string().max(20),
//       blood_group: Joi.string().max(10).valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'),
//       status: Joi.string().valid('active', 'promoted', 'transferred', 'dropped', 'alumni').default('active')
//     })
//   },

//   // Fee invoice
//   feeInvoice: {
//     body: Joi.object({
//       student_id: Joi.string().uuid().required(),
//       total_amount: Joi.number().min(0).precision(2).required(),
//       due_date: Joi.date().iso().min('now'),  // ✅ FIXED
//       invoice_number: Joi.string().max(50),
//       discount_amount: Joi.number().min(0).precision(2).default(0),
//       paid_amount: Joi.number().min(0).precision(2).default(0)
//     })
//   },

//   // Pagination
//   pagination: {
//     query: Joi.object({
//       page: Joi.number().integer().min(1).default(1),
//       limit: Joi.number().integer().min(1).max(100).default(20),
//       search: Joi.string().trim().max(100),
//       sort: Joi.string().valid('asc', 'desc').default('desc'),
//       order: Joi.string().max(50)
//     })
//   },

//   // Upgrade plan
//   upgradePlan: {
//     body: Joi.object({
//       plan_id: Joi.string().valid('basic', 'pro', 'enterprise').required(),
//       billing_cycle: Joi.string().valid('monthly', 'annually').default('monthly')
//     })
//   },

//   // Attendance
//   attendanceMark: {
//     body: Joi.object({
//       student_id: Joi.string().uuid().required(),
//       status: Joi.string().valid('present', 'absent', 'late', 'half-day', 'leave').required(),
//       attendance_date: Joi.date().iso(),  // ✅ FIXED
//       remarks: Joi.string().max(500)
//     })
//   },

//   // UUID param
//   uuidParam: {
//     params: Joi.object({
//       id: Joi.string().uuid().required()
//     })
//   }
// };

// module.exports = {
//   validate,
//   schemas
// };


// Code Change --------------------------------
// middleware/validation.js - COMPLETE UPDATED VERSION

const Joi  = require('joi');
const logger = require('../utils/logger');


// ============================================
// VALIDATE MIDDLEWARE
// ============================================
const validate = (schema, options = {}) => {
  return (req, res, next) => {
    const { body, query, params } = req;

    const { error } = Joi.object(schema).validate(
      { body, query, params },
      {
        abortEarly:    false,
        stripUnknown:  true,
        ...options
      }
    );

    if (error) {
      const validationErrors = error.details.map(detail => ({
        field:   detail.path.join('.'),
        message: detail.message.replace(/['"]/g, ''),
        value:   detail.context?.value || 'unknown'
      }));

      logger.warn('Validation failed:', {
        ip:     req.ip,
        path:   req.path,
        errors: validationErrors.slice(0, 5)
      });

      return res.status(422).json({
        success: false,
        error:   'Validation failed',
        details: validationErrors
      });
    }

    req.validated = { body, query, params };
    next();
  };
};


// ============================================
// REUSABLE FIELD DEFINITIONS
// ============================================
const fields = {
  uuid:         Joi.string().uuid(),
  uuidRequired: Joi.string().uuid().required(),
  email:        Joi.string().email().lowercase().trim(),
  phone:        Joi.string().pattern(/^[6-9]\d{9}$/).messages({
                  'string.pattern.base': 'Phone must be a valid 10-digit Indian number'
                }),
  password:     Joi.string()
                  .min(8)
                  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
                  .messages({
                    'string.pattern.base': 'Password must have uppercase, lowercase, number and special character (@$!%*?&)'
                  }),
  isoDate:      Joi.date().iso(),
  hexColor:     Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).messages({
                  'string.pattern.base': 'Color must be a valid hex code e.g. #1e40af'
                }),
  bloodGroup:   Joi.string().valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'),
  status:       (values) => Joi.string().valid(...values),
  pagination: {
    page:  Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    sort:  Joi.string().valid('asc', 'desc').default('desc'),
    order: Joi.string().max(50),
    search: Joi.string().trim().max(100)
  }
};


// ============================================
// VALIDATION SCHEMAS
// ============================================
const schemas = {

  // ─────────────────────────────────────────
  // AUTH
  // ─────────────────────────────────────────

  login: {
    body: Joi.object({
      email:    fields.email.required(),
      password: Joi.string().min(6).required()
    })
  },

  refreshToken: {
    body: Joi.object({
      refresh_token: Joi.string().required()
    })
  },

  forgotPassword: {
    body: Joi.object({
      email: fields.email.required()
    })
  },

  resetPassword: {
    body: Joi.object({
      password:         fields.password.required(),
      confirm_password: Joi.string()
                          .valid(Joi.ref('password'))
                          .required()
                          .messages({ 'any.only': 'Passwords do not match' })
    })
  },

  changePassword: {
    body: Joi.object({
      current_password: Joi.string().required(),
      new_password:     fields.password.required(),
      confirm_password: Joi.string()
                          .valid(Joi.ref('new_password'))
                          .required()
                          .messages({ 'any.only': 'Passwords do not match' })
    })
  },

  superAdminRegistration: {
    body: Joi.object({
      first_name: Joi.string().min(2).max(50).required(),
      last_name:  Joi.string().min(2).max(50).required(),
      email:      fields.email.required(),
      password:   fields.password.required(),
      setup_key:  Joi.string().required()
    })
  },


  // ─────────────────────────────────────────
  // SCHOOL
  // ─────────────────────────────────────────

  schoolRegistration: {
    body: Joi.object({
      school_name:       Joi.string().min(2).max(255).required(),
      email:             fields.email.required(),
      phone:             fields.phone.required(),
      subscription_plan: Joi.string().valid('trial', 'basic', 'pro', 'enterprise').default('trial')
    })
  },

  schoolUpdate: {
    body: Joi.object({
      school_name:    Joi.string().min(2).max(255),
      phone:          fields.phone,
      address:        Joi.string().max(500),
      city:           Joi.string().max(100),
      state:          Joi.string().max(100),
      pincode:        Joi.string().pattern(/^\d{6}$/).messages({ 'string.pattern.base': 'Pincode must be 6 digits' }),
      logo_url:       Joi.string().uri().allow(null),
      primary_color:  fields.hexColor,
      academic_year_start_month: Joi.number().integer().min(1).max(12)
    }).min(1)
  },

  upgradePlan: {
    body: Joi.object({
      plan_id:       Joi.string().valid('basic', 'pro', 'enterprise').required(),
      billing_cycle: Joi.string().valid('monthly', 'annually').default('monthly')
    })
  },


  // ─────────────────────────────────────────
  // STUDENTS
  // ─────────────────────────────────────────

  studentCreate: {
    body: Joi.object({
      first_name:       Joi.string().min(2).max(100).required(),
      last_name:        Joi.string().min(2).max(100).required(),
      email:            fields.email,
      phone:            fields.phone,
      admission_number: Joi.string().alphanum().min(3).max(50).required(),
      class_id:         fields.uuidRequired,
      section_id:       fields.uuid.allow(null),
      academic_year_id: fields.uuid,
      father_name:      Joi.string().max(100).allow('', null),
      mother_name:      Joi.string().max(100).allow('', null),
      guardian_phone:   fields.phone,
      date_of_birth:    fields.isoDate,
      roll_number:      Joi.string().max(20).allow('', null),
      blood_group:      fields.bloodGroup,
      address:          Joi.string().max(500).allow('', null),
      status:           Joi.string().valid('active', 'promoted', 'transferred', 'dropped', 'alumni').default('active')
    })
  },

  studentUpdate: {
    body: Joi.object({
      first_name:     Joi.string().min(2).max(100),
      last_name:      Joi.string().min(2).max(100),
      phone:          fields.phone,
      father_name:    Joi.string().max(100).allow('', null),
      mother_name:    Joi.string().max(100).allow('', null),
      guardian_phone: fields.phone,
      date_of_birth:  fields.isoDate,
      roll_number:    Joi.string().max(20).allow('', null),
      blood_group:    fields.bloodGroup,
      address:        Joi.string().max(500).allow('', null),
      status:         Joi.string().valid('active', 'promoted', 'transferred', 'dropped', 'alumni')
    }).min(1)
  },

  studentPromote: {
    body: Joi.object({
      next_class_id:   fields.uuidRequired,
      next_section_id: fields.uuid.allow(null)
    })
  },

  bulkStudents: {
    body: Joi.object({
      students: Joi.array().items(
        Joi.object({
          first_name:       Joi.string().min(2).max(100).required(),
          last_name:        Joi.string().min(2).max(100).required(),
          admission_number: Joi.string().alphanum().min(3).max(50).required(),
          email:            fields.email,
          phone:            fields.phone,
          class_id:         fields.uuidRequired,
          section_id:       fields.uuid.allow(null)
        })
      ).min(1).max(200).required()
    })
  },


  // ─────────────────────────────────────────
  // TEACHERS
  // ─────────────────────────────────────────

  teacherCreate: {
    body: Joi.object({
      first_name:         Joi.string().min(2).max(100).required(),
      last_name:          Joi.string().min(2).max(100).required(),
      email:              fields.email.required(),
      phone:              fields.phone.required(),
      employee_id:        Joi.string().max(50).required(),
      qualification:      Joi.string().max(200),
      specialization:     Joi.string().max(200),
      experience_years:   Joi.number().integer().min(0).max(50),
      joining_date:       fields.isoDate,
      employment_type:    Joi.string().valid('permanent', 'contract', 'part-time').default('permanent'),
      designation:        Joi.string().max(100),
      department:         Joi.string().max(100),
      salary:             Joi.number().min(0).precision(2)
    })
  },

  teacherUpdate: {
    body: Joi.object({
      first_name:       Joi.string().min(2).max(100),
      last_name:        Joi.string().min(2).max(100),
      phone:            fields.phone,
      qualification:    Joi.string().max(200),
      specialization:   Joi.string().max(200),
      experience_years: Joi.number().integer().min(0).max(50),
      employment_type:  Joi.string().valid('permanent', 'contract', 'part-time'),
      designation:      Joi.string().max(100),
      department:       Joi.string().max(100),
      salary:           Joi.number().min(0).precision(2),
      status:           Joi.string().valid('active', 'inactive', 'on-leave')
    }).min(1)
  },


  // ─────────────────────────────────────────
  // CLASSES & SECTIONS
  // ─────────────────────────────────────────

  classCreate: {
    body: Joi.object({
      class_name:    Joi.string().min(1).max(50).required(),
      class_code:    Joi.string().max(20),
      display_order: Joi.number().integer().min(1).default(1)
    })
  },

  sectionCreate: {
    body: Joi.object({
      class_id:          fields.uuidRequired,
      academic_year_id:  fields.uuidRequired,
      section_name:      Joi.string().min(1).max(10).required(),
      max_students:      Joi.number().integer().min(1).max(200).default(40),
      class_teacher_id:  fields.uuid.allow(null)
    })
  },


  // ─────────────────────────────────────────
  // SUBJECTS
  // ─────────────────────────────────────────

  subjectCreate: {
    body: Joi.object({
      subject_name: Joi.string().min(2).max(100).required(),
      subject_code: Joi.string().max(20).required(),
      subject_type: Joi.string().valid('theory', 'practical', 'both').default('theory'),
      is_elective:  Joi.boolean().default(false)
    })
  },


  // ─────────────────────────────────────────
  // ATTENDANCE
  // ─────────────────────────────────────────

  attendanceMark: {
    body: Joi.object({
      student_id:      fields.uuidRequired,
      status:          Joi.string().valid('present', 'absent', 'late', 'half-day', 'leave').required(),
      attendance_date: fields.isoDate,
      remarks:         Joi.string().max(500).allow('', null)
    })
  },

  attendanceBulk: {
    body: Joi.object({
      class_id:         fields.uuidRequired,
      section_id:       fields.uuid,
      academic_year_id: fields.uuidRequired,
      attendance_date:  fields.isoDate.required(),
      attendance: Joi.array().items(
        Joi.object({
          student_id: fields.uuidRequired,
          status:     Joi.string().valid('present', 'absent', 'late', 'half-day', 'leave').required(),
          remarks:    Joi.string().max(500).allow('', null)
        })
      ).min(1).required()
    })
  },


  // ─────────────────────────────────────────
  // EXAMS & RESULTS
  // ─────────────────────────────────────────

  examCreate: {
    body: Joi.object({
      exam_name:        Joi.string().min(3).max(200).required(),
      exam_type:        Joi.string().valid('mid-term', 'final', 'unit-test', 'pre-board', 'other').required(),
      academic_year_id: fields.uuidRequired,
      start_date:       fields.isoDate.required(),
      end_date:         fields.isoDate.required(),
      description:      Joi.string().max(500).allow('', null)
    })
  },

  examSchedule: {
    body: Joi.object({
      class_id:    fields.uuidRequired,
      section_id:  fields.uuid.allow(null),
      subject_id:  fields.uuidRequired,
      exam_date:   fields.isoDate.required(),
      start_time:  Joi.string().pattern(/^\d{2}:\d{2}$/).required(),
      end_time:    Joi.string().pattern(/^\d{2}:\d{2}$/).required(),
      max_marks:   Joi.number().min(1).required(),
      passing_marks: Joi.number().min(0),
      room_number: Joi.string().max(50).allow('', null)
    })
  },

  bulkResults: {
    body: Joi.object({
      subject_id: fields.uuidRequired,
      results: Joi.array().items(
        Joi.object({
          student_id:    fields.uuidRequired,
          marks_obtained: Joi.number().min(0).required(),
          grade:         Joi.string().max(5).allow('', null),
          remarks:       Joi.string().max(500).allow('', null)
        })
      ).min(1).required()
    })
  },


  // ─────────────────────────────────────────
  // FEES
  // ─────────────────────────────────────────

  feeStructure: {
    body: Joi.object({
      academic_year_id: fields.uuidRequired,
      class_id:         fields.uuidRequired,
      fee_name:         Joi.string().min(2).max(100).required(),
      amount:           Joi.number().min(0).precision(2).required(),
      frequency:        Joi.string().valid('one-time', 'monthly', 'quarterly', 'half-yearly', 'annually').required(),
      due_day:          Joi.number().integer().min(1).max(31),
      is_mandatory:     Joi.boolean().default(true),
      description:      Joi.string().max(500).allow('', null)
    })
  },

  feeInvoice: {
    body: Joi.object({
      student_id:      fields.uuidRequired,
      total_amount:    Joi.number().min(0).precision(2).required(),
      due_date:        fields.isoDate.min('now').required(),
      invoice_number:  Joi.string().max(50).allow('', null),
      discount_amount: Joi.number().min(0).precision(2).default(0),
      paid_amount:     Joi.number().min(0).precision(2).default(0)
    })
  },

  generateInvoices: {
    body: Joi.object({
      academic_year_id: fields.uuidRequired,
      class_id:         fields.uuidRequired,
      month:            Joi.number().integer().min(1).max(12).required(),
      year:             Joi.number().integer().min(2020).max(2100).required(),
      due_date:         fields.isoDate.required()
    })
  },

  recordPayment: {
    body: Joi.object({
      invoice_id:         fields.uuidRequired,
      amount:             Joi.number().min(1).precision(2).required(),
      payment_method:     Joi.string().valid('cash', 'upi', 'netbanking', 'card', 'cheque', 'dd').required(),
      payment_gateway:    Joi.string().valid('razorpay', 'paytm', 'stripe', 'manual').allow(null),
      transaction_id:     Joi.string().max(100).allow('', null),
      payment_status:     Joi.string().valid('success', 'pending', 'failed').default('success'),
      receipt_number:     Joi.string().max(50).allow('', null),
      remarks:            Joi.string().max(500).allow('', null)
    })
  },

  razorpayOrder: {
    body: Joi.object({
      invoice_id: fields.uuidRequired,
      amount:     Joi.number().min(1).required()
    })
  },

  razorpayVerify: {
    body: Joi.object({
      razorpay_order_id:   Joi.string().required(),
      razorpay_payment_id: Joi.string().required(),
      razorpay_signature:  Joi.string().required()
    })
  },


  // ─────────────────────────────────────────
  // NOTICES
  // ─────────────────────────────────────────

  noticeCreate: {
    body: Joi.object({
      title:           Joi.string().min(3).max(200).required(),
      content:         Joi.string().min(10).required(),
      notice_type:     Joi.string().valid('general', 'holiday', 'exam', 'event', 'urgent').default('general'),
      target_audience: Joi.string().valid('all', 'teachers', 'students', 'parents', 'class').default('all'),
      target_class_id: fields.uuid.allow(null),
      attachment_url:  Joi.string().uri().allow('', null)
    })
  },


  // ─────────────────────────────────────────
  // MESSAGES
  // ─────────────────────────────────────────

  messageCreate: {
    body: Joi.object({
      receiver_user_id:  fields.uuidRequired,
      subject:           Joi.string().min(2).max(200).required(),
      message_body:      Joi.string().min(1).max(5000).required(),
      parent_message_id: fields.uuid.allow(null)
    })
  },

  broadcastMessage: {
    body: Joi.object({
      subject:         Joi.string().min(2).max(200).required(),
      message_body:    Joi.string().min(1).max(5000).required(),
      target_audience: Joi.string().valid('all', 'teachers', 'students', 'parents', 'class').required(),
      target_class_id: fields.uuid.allow(null)
    })
  },


  // ─────────────────────────────────────────
  // TIMETABLE
  // ─────────────────────────────────────────

  timetableCreate: {
    body: Joi.object({
      academic_year_id: fields.uuidRequired,
      class_id:         fields.uuidRequired,
      section_id:       fields.uuid.allow(null),
      day_of_week:      Joi.number().integer().min(1).max(7).required(),
      period_number:    Joi.number().integer().min(1).max(12).required(),
      start_time:       Joi.string().pattern(/^\d{2}:\d{2}$/).required(),
      end_time:         Joi.string().pattern(/^\d{2}:\d{2}$/).required(),
      subject_id:       fields.uuidRequired,
      teacher_id:       fields.uuid.allow(null),
      room_number:      Joi.string().max(50).allow('', null)
    })
  },


  // ─────────────────────────────────────────
  // ACADEMIC YEAR
  // ─────────────────────────────────────────

  academicYearCreate: {
    body: Joi.object({
      year_name:  Joi.string().min(4).max(20).required(),
      start_date: fields.isoDate.required(),
      end_date:   fields.isoDate.required(),
      is_current: Joi.boolean().default(false)
    })
  },


  // ─────────────────────────────────────────
  // COMMON
  // ─────────────────────────────────────────

  pagination: {
    query: Joi.object({
      page:   fields.pagination.page,
      limit:  fields.pagination.limit,
      search: fields.pagination.search,
      sort:   fields.pagination.sort,
      order:  fields.pagination.order
    })
  },

  uuidParam: {
    params: Joi.object({
      id: fields.uuidRequired
    })
  },

  uuidParamStudent: {
    params: Joi.object({
      student_id: fields.uuidRequired
    })
  },

  uuidParamTeacher: {
    params: Joi.object({
      teacher_id: fields.uuidRequired
    })
  }

};


module.exports = { validate, schemas };
