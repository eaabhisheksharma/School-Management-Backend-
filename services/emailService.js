// services/emailService.js

const nodemailer = require('nodemailer');
const logger = require('../utils/logger');
const { User, School } = require('../models');

/**
 * Email Service (Nodemailer + SMTP).
 * Supports Gmail, AWS SES, SendGrid, etc.
 */
class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      },
      pool: true, // Connection pooling
      maxConnections: 5,
      maxMessages: 100
    });

    // Verify connection on startup
    this.transporter.verify((error, success) => {
      if (error) {
        logger.error('Email transporter failed:', error);
      } else {
        logger.info('Email transporter ready');
      }
    });
  }

  /**
   * Send transactional email.
   */
  async sendEmail(options) {
    const defaults = {
      from: `"${process.env.FROM_EMAIL_NAME || 'School Management'}" <${process.env.FROM_EMAIL}>`,
      replyTo: process.env.FROM_EMAIL,
      textEncoding: 'base64'
    };

    const mailOptions = { ...defaults, ...options };

    try {
      const result = await this.transporter.sendMail(mailOptions);
      logger.info('Email sent:', {
        to: mailOptions.to,
        subject: mailOptions.subject,
        messageId: result.messageId
      });
      return result;
    } catch (error) {
      logger.error('Email failed:', {
        to: mailOptions.to,
        subject: mailOptions.subject,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Welcome email for new school principal.
   */
  async sendSchoolWelcome(school, principalEmail, tempPassword) {
    const loginUrl = `${process.env.APP_URL}/login`;
    
    await this.sendEmail({
      to: principalEmail,
      subject: `Welcome to ${school.school_name}!`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px;">
          <h2>Welcome to ${school.school_name}!</h2>
          <p>Your school management system is ready.</p>
          
          <div style="background: #f5f5f5; padding: 20px; border-radius: 8px;">
            <h3>Login Details:</h3>
            <p><strong>Email:</strong> ${principalEmail}</p>
            <p><strong>Temporary Password:</strong> ${tempPassword}</p>
            <p><em>Please change your password immediately after login.</em></p>
          </div>
          
          <p><a href="${loginUrl}" style="background: #1e40af; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">Login Now</a></p>
          
          <p>School URL: <strong>${school.subdomain}.${process.env.APP_DOMAIN}</strong></p>
          <p>Need help? Reply to this email.</p>
          
          <hr>
          <p style="color: #666; font-size: 12px;">
            This is an automated email. Please do not reply.
          </p>
        </div>
      `
    });
  }

  /**
   * Student admission confirmation.
   */
  async sendStudentAdmission(student, loginDetails) {
    await this.sendEmail({
      to: student.guardian_email || student.User.email,
      subject: `Admission Confirmation - ${student.admission_number}`,
      html: `
        <h2>Admission Confirmed!</h2>
        <p>${student.User.first_name} ${student.User.last_name} has been admitted.</p>
        <p><strong>Admission Number:</strong> ${student.admission_number}</p>
        <p><strong>Login:</strong> ${loginDetails.email} / ${loginDetails.password}</p>
      `
    });
  }

  /**
   * Fee reminder.
   */
  async sendFeeReminder(invoice, student) {
    await this.sendEmail({
      to: student.guardian_email || student.User.email,
      subject: `Fee Reminder - Invoice ${invoice.invoice_number}`,
      html: `
        <h3>Fee Payment Reminder</h3>
        <p>Invoice: ${invoice.invoice_number}</p>
        <p>Amount: ₹${invoice.total_amount}</p>
        <p>Due Date: ${invoice.due_date}</p>
        <p><a href="${process.env.APP_URL}/pay/${invoice.invoice_id}">Pay Now</a></p>
      `
    });
  }

  /**
   * Attendance low alert (below 75%).
   */
  async sendAttendanceAlert(student, attendanceRate) {
    await this.sendEmail({
      to: student.guardian_email || student.User.email,
      subject: `Low Attendance Alert - ${student.User.first_name}`,
      html: `
        <h3>Attendance Alert</h3>
        <p>${student.User.first_name}'s attendance is ${attendanceRate}% this month.</p>
        <p>Please ensure regular attendance.</p>
      `
    });
  }

  /**
   * Bulk send (for announcements).
   */
  async sendBulkNotices(recipients, subject, html) {
    const results = { success: 0, failed: 0, errors: [] };

    for (const recipient of recipients) {
      try {
        await this.sendEmail({
          to: recipient.email,
          subject,
          html
        });
        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push({ email: recipient.email, error: error.message });
      }
    }

    return results;
  }
}

module.exports = new EmailService();
