// config/plans.js

/**
 * Central config for all subscription plans.
 * Use this ONLY as a static config, no DB calls here.
 */

const plans = {
  trial: {
    id: 'trial',
    name: 'Free Trial',
    description: '14-day full access trial for new schools.',
    price_monthly: 0,
    price_annually: 0,
    currency: 'INR',
    trial_days: 14,
    is_public: false, // not visible on pricing page
    limits: {
      max_students: 50,
      max_teachers: 5,
      storage_gb: 1,
      sms_per_month: 0,
      email_per_month: 500
    },
    features: [
      'student_management',
      'teacher_management',
      'attendance',
      'basic_reports',
      'fee_management'
    ]
  },

  basic: {
    id: 'basic',
    name: 'Basic',
    description: 'For small schools getting started with digitization.',
    price_monthly: 2999,    // INR
    price_annually: 29990,  // 2 months free
    currency: 'INR',
    trial_days: 0,
    is_public: true,
    limits: {
      max_students: 200,
      max_teachers: 20,
      storage_gb: 10,
      sms_per_month: 500,
      email_per_month: 2000
    },
    features: [
      'student_management',
      'teacher_management',
      'class_section_management',
      'attendance',
      'exam_result_management',
      'assignments',
      'fee_management',
      'parent_portal',
      'basic_reports'
    ]
  },

  pro: {
    id: 'pro',
    name: 'Professional',
    description: 'For growing schools that need automation and analytics.',
    price_monthly: 5999,
    price_annually: 59990,
    currency: 'INR',
    trial_days: 0,
    is_public: true,
    limits: {
      max_students: 500,
      max_teachers: 50,
      storage_gb: 50,
      sms_per_month: 2000,
      email_per_month: 10000
    },
    features: [
      'all_basic_features',
      'advanced_reports',
      'custom_branding',
      'sms_notifications',
      'email_notifications',
      'timetable_management',
      'document_management',
      'mobile_web_support'
    ]
  },

  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'For large institutions needing customization and SLAs.',
    price_monthly: null,     // custom
    price_annually: null,    // custom
    currency: 'INR',
    trial_days: 0,
    is_public: true,
    limits: {
      max_students: null,    // unlimited
      max_teachers: null,    // unlimited
      storage_gb: null,      // unlimited / contract-based
      sms_per_month: null,
      email_per_month: null
    },
    features: [
      'all_pro_features',
      'dedicated_schema',
      'custom_domain',
      'white_label',
      'priority_support',
      'api_access',
      'on_premise_option'
    ]
  }
};

/**
 * Helper: get plan by id (with basic safety).
 */
function getPlan(planId) {
  if (!planId) return null;
  return plans[planId] || null;
}

/**
 * Helper: pick public plans for pricing page.
 */
function getPublicPlans() {
  return Object.values(plans).filter((p) => p.is_public);
}

/**
 * Helper: apply plan limits to a school row payload
 * (used when activating/changing a plan).
 */
function applyPlanLimitsToSchool(planId, schoolPayload = {}) {
  const plan = getPlan(planId);
  if (!plan) {
    throw new Error(`Unknown plan: ${planId}`);
  }

  const updated = { ...schoolPayload };

  if (plan.limits.max_students !== null) {
    updated.max_students = plan.limits.max_students;
  }
  if (plan.limits.max_teachers !== null) {
    updated.max_teachers = plan.limits.max_teachers;
  }
  if (plan.limits.storage_gb !== null) {
    updated.storage_limit_gb = plan.limits.storage_gb;
  }

  updated.subscription_plan = planId;
  return updated;
}

module.exports = {
  plans,
  getPlan,
  getPublicPlans,
  applyPlanLimitsToSchool
};
