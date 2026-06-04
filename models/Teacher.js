'use strict';

module.exports = (sequelize, DataTypes) => {
  const Teacher = sequelize.define(
    'Teacher',
    {
      teacher_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'teacherid' },
      school_id: { type: DataTypes.UUID, allowNull: false, field: 'schoolid' },
      user_id: { type: DataTypes.UUID, allowNull: false, unique: true, field: 'userid' },
      employee_id: { type: DataTypes.STRING(50), allowNull: false, field: 'employeeid' },
      qualification: { type: DataTypes.STRING(255), allowNull: true },
      specialization: { type: DataTypes.STRING(255), allowNull: true },
      experience_years: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 0, field: 'experienceyears', validate: { min: 0 } },
      joining_date: { type: DataTypes.DATEONLY, allowNull: false, field: 'joiningdate' },
      employment_type: { type: DataTypes.STRING(50), allowNull: true, field: 'employmenttype' },
      designation: { type: DataTypes.STRING(100), allowNull: true },
      department: { type: DataTypes.STRING(100), allowNull: true },
      salary: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
      resume_url: { type: DataTypes.TEXT, allowNull: true, field: 'resumeurl' },
      certificates_url: { type: DataTypes.ARRAY(DataTypes.TEXT), allowNull: true, field: 'certificatesurl' },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'isactive' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' },
      updated_at: { type: DataTypes.DATE, allowNull: false, field: 'updatedat' }
    },
    {
      tableName: 'teachers',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      scopes: {
        active: { where: { is_active: true } },
        tenant: (schoolId) => ({ where: { school_id: schoolId } })
      },
      hooks: {
        beforeValidate: (row) => {
          if (row.employee_id) row.employee_id = row.employee_id.trim().toUpperCase();
          if (row.qualification) row.qualification = row.qualification.trim();
          if (row.specialization) row.specialization = row.specialization.trim();
        }
      }
    }
  );

  Teacher.associate = (models) => {
    Teacher.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    Teacher.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Teacher.hasMany(models.Section, { foreignKey: 'class_teacher_id', as: 'managed_sections' });
    Teacher.hasMany(models.Attendance, { foreignKey: 'marked_by_teacher_id', as: 'marked_attendance' });
  };

  return Teacher;
};
