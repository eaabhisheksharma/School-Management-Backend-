// middleware/errorHandler.js

const logger = require('../utils/logger');

/**
 * Global error handler middleware.
 * Catches all unhandled errors and formats consistent responses.
 * Logs detailed errors for debugging.
 */
const errorHandler = (err, req, res, next) => {
  // Set default status code
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  
  // Default error object
  const error = {
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  };

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(422).json({
      success: false,
      error: 'Validation Error',
      details: err.details || error.message
    });
  }

  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map(e => ({
      field: e.path,
      message: e.message,
      value: e.value
    }));
    
    return res.status(422).json({
      success: false,
      error: 'Database Validation Error',
      details: errors
    });
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      success: false,
      error: 'Duplicate Entry',
      details: `Field ${err.fields[Object.keys(err.fields)[0]]} already exists`
    });
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      error: 'Invalid Token',
      details: 'Please login again'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      error: 'Token Expired',
      details: 'Please login again'
    });
  }

  // Rate limiting error
  if (err.status === 429) {
    return res.status(429).json({
      success: false,
      error: err.message || 'Too many requests',
      retry_after: err.retry_after || 60
    });
  }

  // Log all errors (except in tests)
  if (process.env.NODE_ENV !== 'test') {
    logger.error('Unhandled error:', {
      message: err.message,
      stack: err.stack,
      url: req.originalUrl,
      method: req.method,
      ip: req.ip || req.connection.remoteAddress,
      user_id: req.user?.user_id || 'anonymous',
      school_id: req.school_id || 'none',
      statusCode
    });
  }

  // Send response
  res.status(statusCode).json({
    success: false,
    error: error.message,
    ...(process.env.NODE_ENV === 'development' && { 
      stack: error.stack,
      ...(req.user && { user: req.user }),
      ...(req.school && { school: req.school.school_id })
    })
  });
};

/**
 * 404 Not Found handler.
 * Catches undefined routes.
 */
const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    path: req.originalUrl,
    method: req.method
  });
};

module.exports = {
  errorHandler,
  notFoundHandler
};
