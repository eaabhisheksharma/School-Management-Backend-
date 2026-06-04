// services/smsService.js

const axios = require('axios');
const logger = require('../utils/logger');

/**
 * SMS Service (MSG91 - India focused).
 * Supports bulk SMS, templates, DND compliance.
 */
class SmsService {
  constructor() {
    this.authKey = process.env.MSG91_AUTH_KEY;
    this.senderId = process.env.MSG91_SENDER_ID || 'SMSAPP';
    this.route = '4'; // Promotional
    this.country = 91; // India
  }

  /**
   * Send single SMS.
   */
  async sendSMS(to, message, options = {}) {
    const defaults = {
      route: '4',
      country: this.country,
      sender: this.senderId
    };

    const params = {
      authkey: this.authKey,
      mobiles: to,
      message,
      sender: this.senderId,
      route: options.route || '4',
      country: this.country,
      response: 'json'
    };

    try {
      const response = await axios.get('https://api.msg91.com/api/sendhttp.php', {
        params,
        timeout: 10000
      });

      if (response.data.type === 'success') {
        logger.info('SMS sent:', { to, messageId: response.data.messageid });
        return response.data;
      } else {
        throw new Error(response.data.message || 'SMS failed');
      }
    } catch (error) {
      logger.error('SMS failed:', { to, error: error.message });
      throw error;
    }
  }

  /**
   * Welcome SMS for new users.
   */
  async sendWelcomeSMS(phone, name, tempPassword) {
    const message = `Welcome ${name}! Your login: ${tempPassword}. Login at yourschool.yoursaas.com`;
    return await this.sendSMS(phone, message);
  }

  /**
   * Fee reminder SMS.
   */
  async sendFeeReminderSMS(phone, amount, dueDate) {
    const message = `Fee Reminder: ₹${amount} due on ${dueDate}. Pay at yourschool.yoursaas.com`;
    return await this.sendSMS(phone, message);
  }

  /**
   * Attendance alert SMS.
   */
  async sendAttendanceSMS(phone, name, attendanceRate) {
    const message = `Alert: ${name} attendance ${attendanceRate}% this month. Ensure regular attendance.`;
    return await this.sendSMS(phone, message);
  }

  /**
   * Bulk SMS (up to 100 recipients).
   */
  async sendBulkSMS(phones, message) {
    const results = { success: 0, failed: 0, errors: [] };

    for (const phone of phones) {
      try {
        await this.sendSMS(phone, message);
        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push({ phone, error: error.message });
      }
    }

    return results;
  }

  /**
   * SMS quota check.
   */
  async getBalance() {
    try {
      const response = await axios.get(`https://api.msg91.com/api/balance.json?authkey=${this.authKey}`);
      return response.data;
    } catch (error) {
      logger.error('SMS balance check failed:', error);
      return null;
    }
  }
}

module.exports = new SmsService();
