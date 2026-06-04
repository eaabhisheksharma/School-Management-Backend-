// utils/jwt.js

const jwt = require('jsonwebtoken');
const logger = require('./logger');

/**
 * JWT Utility Module.
 * Handles token creation, verification, refresh, blacklisting.
 */
class JWTUtils {
  /**
   * Create access token (short-lived).
   */
  createAccessToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      issuer: 'school-management-saas',
      audience: 'school-users'
    });
  }

  /**
   * Create refresh token (long-lived).
   */
  createRefreshToken(payload) {
    return jwt.sign(payload, process.env.REFRESH_TOKEN_SECRET, {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '30d',
      issuer: 'school-management-saas',
      audience: 'refresh'
    });
  }

  /**
   * Verify token and extract payload.
   */
  verifyToken(token, secret = process.env.JWT_SECRET) {
    try {
      const decoded = jwt.verify(token, secret);
      
      // Check issuer/audience
      if (decoded.iss !== 'school-management-saas') {
        throw new Error('Invalid token issuer');
      }
      
      return decoded;
    } catch (error) {
      logger.warn('JWT verification failed:', error.message);
      throw error;
    }
  }

  /**
   * Generate tokens pair for login.
   */
  generateTokenPair(user) {
    const basePayload = {
      user_id: user.user_id,
      school_id: user.school_id,
      email: user.email,
      role: user.role
    };

    return {
      access_token: this.createAccessToken(basePayload),
      refresh_token: this.createRefreshToken({ user_id: user.user_id, school_id: user.school_id })
    };
  }

  /**
   * Refresh access token using refresh token.
   */
  async refreshAccessToken(refreshToken) {
    try {
      const decoded = this.verifyToken(refreshToken, process.env.REFRESH_TOKEN_SECRET);
      
      // Fetch fresh user data
      const { User } = require('../models');
      const user = await User.findByPk(decoded.user_id);
      
      if (!user || !user.is_active) {
        throw new Error('User inactive');
      }

      return this.createAccessToken({
        user_id: user.user_id,
        school_id: user.school_id,
        email: user.email,
        role: user.role
      });
    } catch (error) {
      logger.warn('Token refresh failed:', error.message);
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * Decode token without verification (client-side info).
   */
  decodeToken(token) {
    return jwt.decode(token);
  }

  /**
   * Check if token is expired.
   */
  isTokenExpired(token) {
    try {
      this.verifyToken(token);
      return false;
    } catch (error) {
      return error.name === 'TokenExpiredError';
    }
  }

  /**
   * Extract token from Authorization header.
   */
  extractTokenFromHeader(authHeader) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  /**
   * Token blacklist (Redis-backed).
   * For logout/invalidation before expiry.
   */
  async blacklistToken(token, redisClient) {
    try {
      const decoded = jwt.decode(token);
      const expiry = decoded.exp;
      
      const blacklistKey = `blacklist:${token}`;
      await redisClient.setex(blacklistKey, expiry - Math.floor(Date.now() / 1000), '1');
      
      logger.info('Token blacklisted:', { user_id: decoded.user_id });
    } catch (error) {
      logger.error('Token blacklist error:', error);
    }
  }

  /**
   * Check if token is blacklisted.
   */
  async isTokenBlacklisted(token, redisClient) {
    const blacklistKey = `blacklist:${token}`;
    const isBlacklisted = await redisClient.get(blacklistKey);
    return isBlacklisted !== null;
  }
}

module.exports = new JWTUtils();
