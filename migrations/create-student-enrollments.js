// migrations/YYYYMMDDHHMMSS-create-student-enrollments.js

'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('StudentEnrollments', {
      enrollment_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      school_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'schools',
          key: 'school_id'
        },
        onDelete: 'CASCADE'
      },
      student_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'students',
          key: 'student_id'
        },
        onDelete: 'CASCADE'
      },
      academic_year_id: {
        type: Sequelize.UUID,
        allowNull: false
      },
      class_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'classes',
          key: 'class_id'
        },
        onDelete: 'CASCADE'
      },
      section_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'sections',
          key: 'section_id'
        },
        onDelete: 'CASCADE'
      },
      enrollment_date: {
        type: Sequelize.DATEONLY,
        defaultValue: Sequelize.NOW
      },
      is_current: {
        type: Sequelize.BOOLEAN,
        defaultValue: true
      },
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      }
    });

    // Unique constraint: one active enrollment per student per year
    await queryInterface.addIndex('StudentEnrollments', [
      'school_id', 'student_id', 'academic_year_id'
    ], {
      unique: true,
      name: 'unique_student_year_enrollment'
    });
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('StudentEnrollments');
  }
};
