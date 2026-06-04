
'use strict';

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { User, School, sequelize } = require('../models');
const logger = require('../utils/logger');

const SALT_ROUNDS = 10;

const signAccessToken = (user) => {
  return jwt.sign(
    {
      user_id: user.user_id,
      school_id: user.school_id || null,
      email: user.email,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
};

const signRefreshToken = (user) => {
  return jwt.sign(
    {
      user_id: user.user_id,
      school_id: user.school_id || null
    },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  );
};

const compareUserPassword = async (user, plainPassword) => {
  if (!user || !user.password_hash) return false;
  return bcrypt.compare(plainPassword, user.password_hash);
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password required'
      });
    }

    const user = await User.scope('withSensitive').findOne({
      where: { email },
      include: [
        {
          model: School,
          as: 'school',
          required: false
        }
      ]
    });

    const isPasswordValid = await compareUserPassword(user, password);

    if (!user || !isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        error: 'Account deactivated. Contact administrator.'
      });
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    await user.update({
      last_login_at: new Date(),
      last_login_ip: req.ip || req.connection?.remoteAddress || null
    });

    logger.info(`User logged in: ${user.email || user.mobile_number} (${user.role})`);

    const response = {
      success: true,
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        user_id: user.user_id,
        school_id: user.school_id || null,
        email: user.email,
        mobile_number: user.mobile_number,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role
      }
    };

    if (user.role !== 'super_admin' && user.school) {
      response.user.school = {
        school_id: user.school.school_id,
        school_name: user.school.school_name,
        subdomain: user.school.subdomain,
        subscription_plan: user.school.subscription_plan,
        subscription_status: user.school.subscription_status
      };
    }

    return res.json(response);
  } catch (error) {
    logger.error('Login error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

const registerSchool = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const {
      school_name,
      email,
      phone,
      address,
      city,
      state,
      pincode,
      subscription_plan = 'basic'
    } = req.body;

    if (!school_name || !email) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'school_name and email are required'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Invalid email format'
      });
    }

    const existingSchool = await School.findOne({
      where: { email },
      transaction
    });

    if (existingSchool) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        error: 'School already registered with this email'
      });
    }

    const existingUser = await User.findOne({
      where: { email },
      transaction
    });

    if (existingUser) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        error: 'Email already in use'
      });
    }

    if (phone) {
      const existingPhoneUser = await User.findOne({
        where: { mobile_number: phone },
        transaction
      });

      if (existingPhoneUser) {
        await transaction.rollback();
        return res.status(409).json({
          success: false,
          error: 'Phone number already in use'
        });
      }
    }

    const baseSubdomain = school_name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 20);

    const subdomain = `${baseSubdomain}-${Date.now().toString().slice(-6)}`;
    const principalPassword = 'Welcome@123';
    const principalPasswordHash = await bcrypt.hash(principalPassword, SALT_ROUNDS);

    const school = await School.create(
      {
        school_code: `SCH${Date.now()}`,
        school_name,
        subdomain,
        email,
        phone: phone || null,
        address: address || null,
        city: city || null,
        state: state || null,
        pincode: pincode || null,
        subscription_plan,
        subscription_status: 'trial',
        trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
      },
      { transaction }
    );

    const principal = await User.create(
      {
        school_id: school.school_id,
        email,
        mobile_number: phone || null,
        username: null,
        password_hash: principalPasswordHash,
        first_name: 'Admin',
        last_name: school_name,
        role: 'principal',
        is_active: true,
        email_verified: false,
        mobile_verified: false
      },
      { transaction }
    );

    await transaction.commit();

    logger.info(`New school registered: ${school.school_name} (${school.school_id})`);

    return res.status(201).json({
      success: true,
      message: 'School registered successfully',
      school: {
        school_id: school.school_id,
        school_name: school.school_name,
        subdomain: school.subdomain,
        email: school.email,
        phone: school.phone,
        subscription_plan: school.subscription_plan,
        subscription_status: school.subscription_status,
        trial_ends_at: school.trial_ends_at
      },
      principal: {
        user_id: principal.user_id,
        email: principal.email,
        mobile_number: principal.mobile_number,
        role: principal.role
      },
      next_steps: [
        `Subdomain: ${subdomain}.${process.env.APP_DOMAIN || 'yoursaas.com'}`,
        `Login with: ${email} / ${principalPassword}`,
        'Change your password immediately after first login'
      ]
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('School registration error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Registration failed'
    });
  }
};

const registerSuperAdmin = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const {
      first_name,
      last_name,
      email,
      password,
      mobile_number,
      setup_key
    } = req.body;

    const receivedKey = (setup_key || '').trim();
    const expectedKey = (process.env.SUPERADMIN_SETUP_KEY || '').trim();

    if (!expectedKey) {
      await transaction.rollback();
      return res.status(500).json({
        success: false,
        error: 'SUPERADMIN_SETUP_KEY is not configured'
      });
    }

    if (!receivedKey || receivedKey !== expectedKey) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        error: 'Invalid setup key'
      });
    }

    if (!first_name || !last_name || !password || (!email && !mobile_number)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'first_name, last_name, password and either email or mobile_number are required'
      });
    }

    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

    if (!passwordRegex.test(password)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Password must be 8+ chars with uppercase, lowercase, number and special character (@$!%*?&)'
      });
    }

    const existingSuperAdmin = await User.findOne({
      where: { role: 'super_admin' },
      transaction
    });

    if (existingSuperAdmin) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        error: 'Super admin already exists. Contact system administrator.'
      });
    }

    if (email) {
      const existingEmailUser = await User.findOne({
        where: { email },
        transaction
      });

      if (existingEmailUser) {
        await transaction.rollback();
        return res.status(409).json({
          success: false,
          error: 'Email already in use'
        });
      }
    }

    if (mobile_number) {
      const existingMobileUser = await User.findOne({
        where: { mobile_number },
        transaction
      });

      if (existingMobileUser) {
        await transaction.rollback();
        return res.status(409).json({
          success: false,
          error: 'Mobile number already in use'
        });
      }
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const superAdmin = await User.create(
      {
        school_id: null,
        email: email || null,
        mobile_number: mobile_number || null,
        username: null,
        password_hash: passwordHash,
        first_name,
        last_name,
        role: 'super_admin',
        is_active: true,
        email_verified: !!email,
        mobile_verified: !!mobile_number
      },
      { transaction }
    );

    await transaction.commit();

    logger.info(`Super admin created: ${superAdmin.email || superAdmin.mobile_number}`);

    return res.status(201).json({
      success: true,
      message: 'Super admin created successfully',
      user: {
        user_id: superAdmin.user_id,
        email: superAdmin.email,
        mobile_number: superAdmin.mobile_number,
        first_name: superAdmin.first_name,
        last_name: superAdmin.last_name,
        role: superAdmin.role
      }
    });
  } catch (error) {
    await transaction.rollback();
    logger.error('Super admin registration error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Registration failed'
    });
  }
};

const refreshToken = async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        success: false,
        error: 'Refresh token required'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(refresh_token, process.env.REFRESH_TOKEN_SECRET);
    } catch (err) {
      return res.status(403).json({
        success: false,
        error: 'Invalid or expired refresh token'
      });
    }

    const user = await User.findOne({
      where: {
        user_id: decoded.user_id,
        is_active: true
      }
    });

    if (!user) {
      return res.status(403).json({
        success: false,
        error: 'User not found or deactivated'
      });
    }

    const accessToken = signAccessToken(user);

    return res.json({
      success: true,
      access_token: accessToken
    });
  } catch (error) {
    logger.error('Refresh token error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

const logout = async (req, res) => {
  try {
    logger.info(`User logged out: ${req.user?.email || req.user?.mobile_number || 'unknown'}`);
    return res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    logger.error('Logout error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email required'
      });
    }

    const user = await User.findOne({
      where: { email }
    });

    if (!user) {
      return res.json({
        success: true,
        message: 'If this email exists, a reset link has been sent.'
      });
    }

    const resetToken = jwt.sign(
      { user_id: user.user_id, type: 'password_reset' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    logger.info(`Password reset requested: ${email}`);

    return res.json({
      success: true,
      message: 'If this email exists, a reset link has been sent.',
      ...(process.env.NODE_ENV === 'development' ? { reset_token: resetToken } : {})
    });
  } catch (error) {
    logger.error('Forgot password error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password, confirm_password } = req.body;

    if (!password || !confirm_password) {
      return res.status(400).json({
        success: false,
        error: 'password and confirm_password required'
      });
    }

    if (password !== confirm_password) {
      return res.status(400).json({
        success: false,
        error: 'Passwords do not match'
      });
    }

    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        success: false,
        error: 'Password must be 8+ chars with uppercase, lowercase, number and special character (@$!%*?&)'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired reset token'
      });
    }

    if (decoded.type !== 'password_reset') {
      return res.status(400).json({
        success: false,
        error: 'Invalid token type'
      });
    }

    const user = await User.findByPk(decoded.user_id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    await user.update({
      password_hash: passwordHash,
      password_changed_at: new Date()
    });

    logger.info(`Password reset successful: ${user.email || user.mobile_number}`);

    return res.json({
      success: true,
      message: 'Password reset successfully. Please login with your new password.'
    });
  } catch (error) {
    logger.error('Reset password error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

const changePassword = async (req, res) => {
  try {
    const { current_password, new_password, confirm_password } = req.body;

    if (!current_password || !new_password || !confirm_password) {
      return res.status(400).json({
        success: false,
        error: 'All password fields required'
      });
    }

    if (new_password !== confirm_password) {
      return res.status(400).json({
        success: false,
        error: 'New passwords do not match'
      });
    }

    if (new_password === current_password) {
      return res.status(400).json({
        success: false,
        error: 'New password must be different from current password'
      });
    }

    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

    if (!passwordRegex.test(new_password)) {
      return res.status(400).json({
        success: false,
        error: 'New password must be 8+ chars with uppercase, lowercase, number and special character (@$!%*?&)'
      });
    }

    const user = await User.scope('withSensitive').findByPk(req.user.user_id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const isMatch = await compareUserPassword(user, current_password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Current password is incorrect'
      });
    }

    const passwordHash = await bcrypt.hash(new_password, SALT_ROUNDS);

    await user.update({
      password_hash: passwordHash,
      password_changed_at: new Date()
    });

    logger.info(`Password changed: ${user.email || user.mobile_number}`);

    return res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    logger.error('Change password error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findOne({
      where: { user_id: req.user.user_id },
      attributes: {
        exclude: ['password_hash', 'two_factor_secret']
      },
      include: [
        {
          model: School,
          as: 'school',
          required: false,
          attributes: [
            'school_id',
            'school_name',
            'subdomain',
            'subscription_plan',
            'subscription_status'
          ]
        }
      ]
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    return res.json({
      success: true,
      data: user
    });
  } catch (error) {
    logger.error('Get me error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

module.exports = {
  login,
  loginUser: login,
  registerSchool,
  registerSuperAdmin,
  refreshToken,
  logout,
  logoutUser: logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe
};