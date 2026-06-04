'use strict';

module.exports = (sequelize, DataTypes) => {
  const Section = sequelize.define(
    'Section',
    {
      section_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'sectionid' },
      school_id: { type: DataTypes.UUID, allowNull: false, field: 'schoolid' },
      class_id: { type: DataTypes.UUID, allowNull: false, field: 'classid' },
      academic_year_id: { type: DataTypes.UUID, allowNull: false, field: 'academicyearid' },
      section_name: { type: DataTypes.STRING(50), allowNull: false, field: 'sectionname', validate: { notEmpty: true, len: [1, 50] } },
      max_students: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 40, field: 'maxstudents', validate: { min: 1 } },
      class_teacher_id: { type: DataTypes.UUID, allowNull: true, field: 'classteacherid' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' }
    },
    {
      tableName: 'sections',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
      scopes: {
        tenant: (schoolId) => ({ where: { school_id: schoolId } }),
        withCapacity: { where: { max_students: { [sequelize.Sequelize.Op.gt]: 0 } } }
      },
      hooks: {
        beforeValidate: (row) => {
          if (row.section_name) row.section_name = row.section_name.trim().toUpperCase();
        }
      }
    }
  );

  Section.associate = (models) => {
    Section.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    Section.belongsTo(models.Class, { foreignKey: 'class_id', as: 'class' });
    Section.belongsTo(models.AcademicYear, { foreignKey: 'academic_year_id', as: 'academic_year' });
    Section.belongsTo(models.Teacher, { foreignKey: 'class_teacher_id', as: 'class_teacher' });
    Section.hasMany(models.Attendance, { foreignKey: 'section_id', as: 'attendance_records' });
  };

  return Section;
};
