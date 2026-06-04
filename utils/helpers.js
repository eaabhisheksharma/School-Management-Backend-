// utils/helpers.js

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const logger = require('./logger');

/**
 * Production-ready utility functions.
 * UUIDs, validation, sanitization, formatting.
 */

/**
 * Generate unique school code.
 */
const generateSchoolCode = (prefix = 'SCH') => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 4).toUpperCase();
  return `${prefix}${timestamp}${random}`;
};

/**
 * Generate subdomain from school name.
 */
const generateSubdomain = (name) => {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special chars
    .replace(/\s+/g, '-')         // Replace spaces with -
    .replace(/-+/g, '-')          // Collapse multiple dashes
    .replace(/^-+|-+$/g, '')      // Trim dashes
    .slice(0, 63)                 // DNS limit
    .concat(`-${Math.random().toString(36).substr(2, 4)}`); // Unique suffix
};

/**
 * Validate Indian phone number.
 */
const isValidIndianPhone = (phone) => {
  return /^[6-9]\d{9}$/.test(phone);
};

/**
 * Validate Indian PIN code.
 */
const isValidPincode = (pincode) => {
  return /^\d{6}$/.test(pincode);
};

/**
 * Sanitize filename for storage.
 */
const sanitizeFilename = (filename) => {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 100);
};

/**
 * Format Indian currency.
 */
const formatCurrency = (amount, currency = 'INR') => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 0
  }).format(amount);
};

/**
 * Generate secure password.
 */
const generateSecurePassword = (length = 12) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
  let password = '';
  
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return password;
};

/**
 * Hash password (bcrypt wrapper).
 */
const hashPassword = async (password) => {
  const bcrypt = require('bcryptjs');
  return await bcrypt.hash(password, 12);
};

/**
 * Parse pagination query params.
 */
const parsePagination = (query = {}) => {
  return {
    page: Math.max(1, parseInt(query.page) || 1),
    limit: Math.min(100, Math.max(1, parseInt(query.limit) || 20)),
    offset: Math.max(0, (parseInt(query.page || 1) - 1) * parseInt(query.limit || 20))
  };
};

/**
 * Format date for India (DD-MM-YYYY).
 */
const formatIndianDate = (date) => {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date(date));
};

/**
 * Calculate attendance percentage.
 */
const calculateAttendancePercentage = (presentDays, totalDays) => {
  return totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;
};

/**
 * Generate PDF receipt filename.
 */
const generateReceiptFilename = (invoiceNumber, studentName) => {
  const sanitizedName = studentName.replace(/[^a-zA-Z0-9]/g, '_');
  return `receipt_${invoiceNumber}_${sanitizedName}_${Date.now()}.pdf`;
};

/**
 * Validate email.
 */
const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

/**
 * Shorten text for previews.
 */
const truncateText = (text, maxLength = 100) => {
  return text.length > maxLength 
    ? text.slice(0, maxLength).trim() + '...' 
    : text;
};

/**
 * Generate random color for charts.
 */
const randomColor = () => {
  return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
};

/**
 * Sleep utility (for testing/delay).
 */
const sleep = (ms) => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

/**
 * Deep clone object.
 */
const deepClone = (obj) => {
  return JSON.parse(JSON.stringify(obj));
};

module.exports = {
  // Generation
  generateSchoolCode,
  generateSubdomain,
  generateSecurePassword,
  generateReceiptFilename,
  
  // Validation
  isValidIndianPhone,
  isValidPincode,
  isValidEmail,
  
  // Sanitization
  sanitizeFilename,
  truncateText,
  
  // Formatting
  formatCurrency,
  formatIndianDate,
  
  // Password
  hashPassword,
  
  // Pagination
  parsePagination,
  
  // Attendance
  calculateAttendancePercentage,
  
  // Colors
  randomColor,
  
  // Utils
  sleep,
  deepClone,
  
  // UUID
  uuidv4
};
