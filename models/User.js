'use strict';

const bcrypt = require('bcryptjs');

const USER_ROLES = [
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
];

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    'User',
    {
      user_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'userid' },
      school_id: { type: DataTypes.UUID, allowNull: true, field: 'schoolid' },
      role: { type: DataTypes.ENUM(...USER_ROLES), allowNull: false },
      email: { type: DataTypes.STRING(255), allowNull: true, validate: { isEmail: true } },
      mobile_number: { type: DataTypes.STRING(20), allowNull: true, field: 'mobilenumber' },
      username: { type: DataTypes.STRING(100), allowNull: true },
      password_hash: { type: DataTypes.STRING(255), allowNull: false, field: 'passwordhash' },
      first_name: { type: DataTypes.STRING(100), allowNull: false, field: 'firstname', validate: { notEmpty: true, len: [1, 100] } },
      last_name: { type: DataTypes.STRING(100), allowNull: false, field: 'lastname', validate: { notEmpty: true, len: [1, 100] } },
      date_of_birth: { type: DataTypes.DATEONLY, allowNull: true, field: 'dateofbirth' },
      gender: { type: DataTypes.ENUM('male', 'female', 'other', 'notspecified'), allowNull: false, defaultValue: 'notspecified' },
      profile_picture_url: { type: DataTypes.TEXT, allowNull: true, field: 'profilepictureurl' },
      address: { type: DataTypes.TEXT, allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      state: { type: DataTypes.STRING(100), allowNull: true },
      pincode: { type: DataTypes.STRING(10), allowNull: true },
      country: { type: DataTypes.STRING(100), allowNull: true, defaultValue: 'India' },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'isactive' },
      email_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'emailverified' },
      mobile_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'mobileverified' },
      two_factor_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'twofactorenabled' },
      two_factor_secret: { type: DataTypes.STRING(255), allowNull: true, field: 'twofactorsecret' },
      last_login_at: { type: DataTypes.DATE, allowNull: true, field: 'lastloginat' },
      last_login_ip: { type: DataTypes.STRING(45), allowNull: true, field: 'lastloginip' },
      password_changed_at: { type: DataTypes.DATE, allowNull: true, field: 'passwordchangedat' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' },
      updated_at: { type: DataTypes.DATE, allowNull: false, field: 'updatedat' },
      password: { type: DataTypes.VIRTUAL }
    },
    {
      tableName: 'users',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      defaultScope: { attributes: { exclude: ['password_hash', 'two_factor_secret'] } },
      scopes: {
        withSensitive: { attributes: { include: ['password_hash', 'two_factor_secret'] } },
        active: { where: { is_active: true } },
        tenant: (schoolId) => ({ where: { school_id: schoolId } }),
        byRole: (role) => ({ where: { role } })
      },
      indexes: [
        { fields: ['schoolid'] },
        { fields: ['email'] },
        { fields: ['mobilenumber'] }
      ],
      validate: {
        emailOrMobileRequired() {
          if (!this.email && !this.mobile_number) {
            throw new Error('Either email or mobile_number is required');
          }
        },
        schoolRequiredByRole() {
          if (this.role === 'super_admin' && this.school_id) {
            throw new Error('super_admin cannot belong to a school');
          }
          if (this.role !== 'super_admin' && !this.school_id) {
            throw new Error(`Role ${this.role} requires school_id`);
          }
        }
      },
      hooks: {
        beforeValidate: (user) => {
          if (user.email) user.email = user.email.trim().toLowerCase();
          if (user.mobile_number) user.mobile_number = user.mobile_number.trim();
          if (user.username) user.username = user.username.trim();
          if (user.first_name) user.first_name = user.first_name.trim();
          if (user.last_name) user.last_name = user.last_name.trim();
        },
        beforeSave: async (user) => {
          const rawPassword = user.password || user.password_hash;
          if ((user.changed('password') || user.changed('password_hash')) && rawPassword && !rawPassword.startsWith('$2')) {
            user.password_hash = await bcrypt.hash(rawPassword, 10);
            user.password_changed_at = new Date();
          }
        }
      }
    }
  );

  User.prototype.comparePassword = function (plainPassword) {
    return bcrypt.compare(plainPassword, this.password_hash);
  };

  User.associate = (models) => {
    User.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    User.hasOne(models.Teacher, { foreignKey: 'user_id', as: 'teacher_profile' });
    User.hasOne(models.Student, { foreignKey: 'user_id', as: 'student_profile' });
    User.hasMany(models.Student, { foreignKey: 'parent_user_id', as: 'children' });
  };

  return User;
};
