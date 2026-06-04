'use strict';

module.exports = (sequelize, DataTypes) => {
  const AcademicYear = sequelize.define(
    'AcademicYear',
    {
      academic_year_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'academicyearid' },
      school_id: { type: DataTypes.UUID, allowNull: false, field: 'schoolid' },
      year_name: { type: DataTypes.STRING(50), allowNull: false, field: 'yearname' },
      start_date: { type: DataTypes.DATEONLY, allowNull: false, field: 'startdate' },
      end_date: { type: DataTypes.DATEONLY, allowNull: false, field: 'enddate' },
      is_current: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'iscurrent' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' }
    },
    {
      tableName: 'academicyears',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
      scopes: {
        current: { where: { is_current: true } },
        tenant: (schoolId) => ({ where: { school_id: schoolId } })
      },
      validate: {
        validRange() {
          if (this.start_date && this.end_date && new Date(this.start_date) >= new Date(this.end_date)) {
            throw new Error('start_date must be before end_date');
          }
        }
      },
      hooks: {
        beforeValidate: (row) => {
          if (row.year_name) row.year_name = row.year_name.trim();
        },
        beforeSave: async (row, options) => {
          if (row.is_current && row.school_id) {
            await AcademicYear.update(
              { is_current: false },
              {
                where: {
                  school_id: row.school_id,
                  academic_year_id: { [sequelize.Sequelize.Op.ne]: row.academic_year_id }
                },
                transaction: options.transaction
              }
            );
          }
        }
      }
    }
  );

  AcademicYear.associate = (models) => {
    AcademicYear.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    AcademicYear.hasMany(models.Section, { foreignKey: 'academic_year_id', as: 'sections' });
    AcademicYear.hasMany(models.Attendance, { foreignKey: 'academic_year_id', as: 'attendance_records' });
    AcademicYear.hasMany(models.FeeInvoice, { foreignKey: 'academic_year_id', as: 'fee_invoices' });
  };

  return AcademicYear;
};
