'use strict';

const PERMISSIONS = {
  // Platform level
  manage_schools: ['super_admin'],
  manage_subscriptions: ['super_admin'],
  manage_platform_settings: ['super_admin'],

  // School administration
  manage_users: ['super_admin', 'school_admin', 'principal'],
  manage_students: ['super_admin', 'school_admin', 'principal'],
  manage_teachers: ['super_admin', 'school_admin', 'principal'],
  manage_classes: ['super_admin', 'school_admin', 'principal'],
  manage_sections: ['super_admin', 'school_admin', 'principal'],
  manage_academic_years: ['super_admin', 'school_admin', 'principal'],
  generate_reports: ['super_admin', 'school_admin', 'principal'],

  // Finance
  manage_fees: ['super_admin', 'school_admin', 'principal', 'accountant'],
  collect_payments: ['super_admin', 'school_admin', 'accountant'],
  view_financial_reports: ['super_admin', 'school_admin', 'principal', 'accountant'],

  // Exams and academics
  schedule_exams: ['super_admin', 'school_admin', 'principal'],
  manage_timetable: ['super_admin', 'school_admin', 'principal'],
  create_assignments: ['super_admin', 'school_admin', 'principal', 'teacher'],
  enter_marks: ['super_admin', 'school_admin', 'principal', 'teacher'],
  view_class_students: ['super_admin', 'school_admin', 'principal', 'teacher'],
  mark_attendance: ['super_admin', 'school_admin', 'principal', 'teacher'],

  // Library / reception / operations
  manage_library: ['super_admin', 'school_admin', 'librarian'],
  manage_frontdesk: ['super_admin', 'school_admin', 'receptionist'],
  manage_transport: ['super_admin', 'school_admin', 'driver'],

  // Student / parent
  view_personal_data: ['student'],
  submit_assignments: ['student'],
  view_child_data: ['parent'],
  pay_fees: ['parent'],

  // Common communication / notices
  view_notices: [
    'super_admin',
    'school_admin',
    'principal',
    'teacher',
    'student',
    'parent',
    'accountant',
    'librarian',
    'receptionist',
    'driver',
    'staff'
  ],
  send_messages: [
    'super_admin',
    'school_admin',
    'principal',
    'teacher',
    'parent',
    'receptionist',
    'staff'
  ]
};

module.exports = { PERMISSIONS };