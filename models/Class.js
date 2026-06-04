'use strict';

module.exports = (sequelize, DataTypes) => {
  const Class = sequelize.define(
    'Class',
    {
      class_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'classid' },
      school_id: { type: DataTypes.UUID, allowNull: false, field: 'schoolid' },
      class_name: { type: DataTypes.STRING(100), allowNull: false, field: 'classname', validate: { notEmpty: true, len: [1, 100] } },
      class_code: { type: DataTypes.STRING(50), allowNull: false, field: 'classcode', validate: { notEmpty: true, len: [1, 50] } },
      display_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'displayorder' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' }
    },
    {
      tableName: 'classes',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
      scopes: {
        tenant: (schoolId) => ({ where: { school_id: schoolId } }),
        ordered: { order: [['display_order', 'ASC'], ['class_name', 'ASC']] }
      },
      hooks: {
        beforeValidate: (row) => {
          if (row.class_name) row.class_name = row.class_name.trim();
          if (row.class_code) row.class_code = row.class_code.trim().toUpperCase();
        }
      }
    }
  );

  Class.associate = (models) => {
    Class.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    Class.hasMany(models.Section, { foreignKey: 'class_id', as: 'sections' });
    Class.hasMany(models.Attendance, { foreignKey: 'class_id', as: 'attendance_records' });
  };

  return Class;
};
