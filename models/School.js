'use strict';

module.exports = (sequelize, DataTypes) => {
  const School = sequelize.define(
    'School',
    {
      school_id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        field: 'schoolid'
      },
      school_code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        field: 'schoolcode',
        validate: { len: [2, 50] }
      },
      school_name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'schoolname',
        validate: { notEmpty: true, len: [2, 255] }
      },
      subdomain: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: {
          notEmpty: true,
          len: [3, 100],
          is: /^[a-z0-9-]+$/i
        }
      },
      custom_domain: { type: DataTypes.STRING(255), allowNull: true, field: 'customdomain' },
      subscription_plan: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'basic',
        field: 'subscriptionplan'
      },
      subscription_status: {
        type: DataTypes.ENUM('trial', 'active', 'suspended', 'cancelled'),
        allowNull: false,
        defaultValue: 'trial',
        field: 'subscriptionstatus'
      },
      trial_ends_at: { type: DataTypes.DATE, allowNull: true, field: 'trialendsat' },
      subscription_starts_at: { type: DataTypes.DATE, allowNull: true, field: 'subscriptionstartsat' },
      subscription_ends_at: { type: DataTypes.DATE, allowNull: true, field: 'subscriptionendsat' },
      email: { type: DataTypes.STRING(255), allowNull: false, validate: { isEmail: true } },
      phone: { type: DataTypes.STRING(20), allowNull: true },
      whatsapp_number: { type: DataTypes.STRING(20), allowNull: true, field: 'whatsappnumber' },
      address: { type: DataTypes.TEXT, allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      state: { type: DataTypes.STRING(100), allowNull: true },
      country: { type: DataTypes.STRING(100), allowNull: true, defaultValue: 'India' },
      pincode: { type: DataTypes.STRING(10), allowNull: true },
      academic_year_start_month: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 4,
        field: 'academicyearstartmonth',
        validate: { min: 1, max: 12 }
      },
      currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'INR' },
      timezone: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'Asia/Kolkata' },
      language: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'en' },
      max_students: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100, field: 'maxstudents', validate: { min: 1 } },
      max_teachers: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 20, field: 'maxteachers', validate: { min: 1 } },
      max_staff: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 20, field: 'maxstaff', validate: { min: 1 } },
      storage_limit_gb: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5, field: 'storagelimitgb', validate: { min: 1 } },
      logo_url: { type: DataTypes.TEXT, allowNull: true, field: 'logourl' },
      primary_color: { type: DataTypes.STRING(7), allowNull: true, defaultValue: '#1e40af', field: 'primarycolor' },
      secondary_color: { type: DataTypes.STRING(7), allowNull: true, defaultValue: '#0f172a', field: 'secondarycolor' },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'isactive' },
      is_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'isverified' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' },
      updated_at: { type: DataTypes.DATE, allowNull: false, field: 'updatedat' }
    },
    {
      tableName: 'schools',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      defaultScope: { attributes: { exclude: [] } },
      scopes: {
        active: { where: { is_active: true } },
        verified: { where: { is_verified: true } },
        byStatus: (status) => ({ where: { subscription_status: status } })
      },
      hooks: {
        beforeValidate: (school) => {
          if (school.school_code) school.school_code = school.school_code.trim().toUpperCase();
          if (school.school_name) school.school_name = school.school_name.trim();
          if (school.subdomain) school.subdomain = school.subdomain.trim().toLowerCase();
          if (school.email) school.email = school.email.trim().toLowerCase();
        }
      }
    }
  );

  School.associate = (models) => {
    School.hasMany(models.User, { foreignKey: 'school_id', as: 'users' });
    School.hasMany(models.Teacher, { foreignKey: 'school_id', as: 'teachers' });
    School.hasMany(models.Student, { foreignKey: 'school_id', as: 'students' });
    School.hasMany(models.Class, { foreignKey: 'school_id', as: 'classes' });
    School.hasMany(models.Section, { foreignKey: 'school_id', as: 'sections' });
    School.hasMany(models.AcademicYear, { foreignKey: 'school_id', as: 'academic_years' });
    School.hasMany(models.Attendance, { foreignKey: 'school_id', as: 'attendance_records' });
    School.hasMany(models.FeeInvoice, { foreignKey: 'school_id', as: 'fee_invoices' });
  };

  return School;
};
