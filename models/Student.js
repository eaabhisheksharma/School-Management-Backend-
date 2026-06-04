'use strict';

module.exports = (sequelize, DataTypes) => {
  const Student = sequelize.define(
    'Student',
    {
      student_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'studentid' },
      school_id: { type: DataTypes.UUID, allowNull: false, field: 'schoolid' },
      user_id: { type: DataTypes.UUID, allowNull: false, unique: true, field: 'userid' },
      admission_number: { type: DataTypes.STRING(50), allowNull: false, field: 'admissionnumber' },
      admission_date: { type: DataTypes.DATEONLY, allowNull: false, field: 'admissiondate' },
      roll_number: { type: DataTypes.STRING(50), allowNull: true, field: 'rollnumber' },
      parent_user_id: { type: DataTypes.UUID, allowNull: true, field: 'parentuserid' },
      father_name: { type: DataTypes.STRING(100), allowNull: true, field: 'fathername' },
      mother_name: { type: DataTypes.STRING(100), allowNull: true, field: 'mothername' },
      guardian_name: { type: DataTypes.STRING(100), allowNull: true, field: 'guardianname' },
      guardian_relation: { type: DataTypes.STRING(50), allowNull: true, field: 'guardianrelation' },
      guardian_phone: { type: DataTypes.STRING(20), allowNull: true, field: 'guardianphone' },
      guardian_email: { type: DataTypes.STRING(255), allowNull: true, field: 'guardianemail', validate: { isEmail: true } },
      blood_group: { type: DataTypes.STRING(10), allowNull: true, field: 'bloodgroup' },
      medical_conditions: { type: DataTypes.TEXT, allowNull: true, field: 'medicalconditions' },
      emergency_contact_name: { type: DataTypes.STRING(100), allowNull: true, field: 'emergencycontactname' },
      emergency_contact_phone: { type: DataTypes.STRING(20), allowNull: true, field: 'emergencycontactphone' },
      birth_certificate_url: { type: DataTypes.TEXT, allowNull: true, field: 'birthcertificateurl' },
      aadhar_card_url: { type: DataTypes.TEXT, allowNull: true, field: 'aadharcardurl' },
      transfer_certificate_url: { type: DataTypes.TEXT, allowNull: true, field: 'transfercertificateurl' },
      documents_url: { type: DataTypes.ARRAY(DataTypes.TEXT), allowNull: true, field: 'documentsurl' },
      status: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'active' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' },
      updated_at: { type: DataTypes.DATE, allowNull: false, field: 'updatedat' }
    },
    {
      tableName: 'students',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      scopes: {
        active: { where: { status: 'active' } },
        tenant: (schoolId) => ({ where: { school_id: schoolId } })
      },
      hooks: {
        beforeValidate: (row) => {
          if (row.admission_number) row.admission_number = row.admission_number.trim().toUpperCase();
          if (row.roll_number) row.roll_number = row.roll_number.trim().toUpperCase();
          if (row.guardian_email) row.guardian_email = row.guardian_email.trim().toLowerCase();
        }
      }
    }
  );

  Student.associate = (models) => {
    Student.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    Student.belongsTo(models.User, { foreignKey: 'user_id', as: 'User' });
    Student.belongsTo(models.User, { foreignKey: 'parent_user_id', as: 'parent_user' });
    Student.hasMany(models.Attendance, { foreignKey: 'student_id', as: 'attendance_records' });
    Student.hasMany(models.FeeInvoice, { foreignKey: 'student_id', as: 'fee_invoices' });
  };

  return Student;
};
