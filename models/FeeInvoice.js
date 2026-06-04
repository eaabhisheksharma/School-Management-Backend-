'use strict';

module.exports = (sequelize, DataTypes) => {
  const FeeInvoice = sequelize.define(
    'FeeInvoice',
    {
      invoice_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'invoiceid' },
      school_id: { type: DataTypes.UUID, allowNull: false, field: 'schoolid' },
      student_id: { type: DataTypes.UUID, allowNull: false, field: 'studentid' },
      academic_year_id: { type: DataTypes.UUID, allowNull: false, field: 'academicyearid' },
      invoice_number: { type: DataTypes.STRING(50), allowNull: false, field: 'invoicenumber' },
      invoice_date: { type: DataTypes.DATEONLY, allowNull: false, defaultValue: DataTypes.NOW, field: 'invoicedate' },
      due_date: { type: DataTypes.DATEONLY, allowNull: false, field: 'duedate' },
      total_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: 'totalamount' },
      paid_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0, field: 'paidamount' },
      discount_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0, field: 'discountamount' },
      status: { type: DataTypes.ENUM('pending', 'partial', 'paid', 'overdue', 'cancelled'), allowNull: false, defaultValue: 'pending' },
      created_at: { type: DataTypes.DATE, allowNull: false, field: 'createdat' }
    },
    {
      tableName: 'feeinvoices',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
      scopes: {
        tenant: (schoolId) => ({ where: { school_id: schoolId } }),
        unpaid: { where: { status: ['pending', 'partial', 'overdue'] } }
      },
      validate: {
        validAmounts() {
          const total = Number(this.total_amount || 0);
          const paid = Number(this.paid_amount || 0);
          const discount = Number(this.discount_amount || 0);
          if (total < 0 || paid < 0 || discount < 0) throw new Error('Amounts cannot be negative');
          if (paid + discount > total) throw new Error('paid_amount + discount_amount cannot exceed total_amount');
        },
        validDueDate() {
          if (this.invoice_date && this.due_date && new Date(this.due_date) < new Date(this.invoice_date)) {
            throw new Error('due_date cannot be before invoice_date');
          }
        }
      },
      hooks: {
        beforeValidate: (row) => {
          if (row.invoice_number) row.invoice_number = row.invoice_number.trim().toUpperCase();
        }
      }
    }
  );

  FeeInvoice.associate = (models) => {
    FeeInvoice.belongsTo(models.School, { foreignKey: 'school_id', as: 'school' });
    FeeInvoice.belongsTo(models.Student, { foreignKey: 'student_id', as: 'student' });
    FeeInvoice.belongsTo(models.AcademicYear, { foreignKey: 'academic_year_id', as: 'academic_year' });
  };

  return FeeInvoice;
};
