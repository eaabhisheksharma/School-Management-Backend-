'use strict';

module.exports = (sequelize, DataTypes) => {
  const Attendance = sequelize.define(
    'Attendance',
    {
      attendance_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'attendanceid' },
      school_id: { type: DataTypes.UUID, allowNull: false, field: 'schoolid' },
      student_id: { type: DataTypes.UUID, allowNull: false, field: 'studentid' },
      academic_year_id: { type: DataTypes.UUID, allowNull: false, field: 'academicyearid' },
      class_id: { type: DataTypes.UUID, allowNull: false, field: 'classid' },
      section_id: { type: DataTypes.UUID, allowNull: false, field: 'sectionid' },
      attendance_date: { type: DataTypes.DATEONLY, allowNull: false, field: 'attendancedate' },
      status: { type: DataTypes.ENUM('present', 'absent', 'late', 'halfday', 'holiday'), allowNull: false },
      marked_by_teacher_id: { type: DataTypes.UUID, allowNull: true, field: 'markedbyteacherid' },
      marked_at: { type: DataTypes.DATE, allowNull: false, field: 'markedat' },
      remarks: { type: DataTypes.TEXT, allowNull: true }
    },
    {
      tableName: 'attendance',
      timestamps: false,
      scopes: {
        tenant: (schoolId) => ({ where: { school_id: schoolId } }),
        today: {
          where: sequelize.where(
            sequelize.fn('DATE', sequelize.col('attendancedate')),
            sequelize.fn('CURRENT_DATE')
          )
        }
      }
    }
  );

  Attendance.associate = (models) => {
    Attendance.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    Attendance.belongsTo(models.Student, { foreignKey: 'student_id', as: 'student' });
    Attendance.belongsTo(models.AcademicYear, { foreignKey: 'academic_year_id', as: 'academic_year' });
    Attendance.belongsTo(models.Class, { foreignKey: 'class_id', as: 'class' });
    Attendance.belongsTo(models.Section, { foreignKey: 'section_id', as: 'section' });
    Attendance.belongsTo(models.Teacher, { foreignKey: 'marked_by_teacher_id', as: 'marked_by_teacher' });
  };

  return Attendance;
};
