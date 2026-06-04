// utils/logger.js

const winston = require('winston');
const path = require('path');
const { format } = winston;

/**
 * Production Winston logger with rotation, levels, and structured output.
 */
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    format.splat(),
    process.env.NODE_ENV === 'development' 
      ? format.colorize({ all: true })
      : format.uncolorize(),
    format.printf(({ timestamp, level, message, stack }) => {
      const log = `${timestamp} [${level.toUpperCase()}]: ${message}`;
      return stack ? `${log}\n${stack}` : log;
    })
  ),
  transports: [
    // Console (development + production)
    new winston.transports.Console({
      format: process.env.NODE_ENV === 'production' 
        ? format.simple()
        : format.combine(
            format.colorize({ all: true }),
            format.simple()
          )
    }),

    // Error file (always)
    new winston.transports.File({
      filename: path.join('logs', 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      tailable: true
    }),

    // Combined file (production)
    ...(process.env.NODE_ENV === 'production' ? [
      new winston.transports.File({
        filename: path.join('logs', 'combined.log'),
        maxsize: 10485760, // 10MB
        maxFiles: 10,
        tailable: true
      })
    ] : [])
  ],

  // Structured logging for JSON tools (ELK, Datadog)
  ...(process.env.NODE_ENV === 'production' && {
    format: format.combine(
      format.timestamp(),
      format.errors({ stack: true }),
      format.json()
    )
  })
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', { error: error.message, stack: error.stack });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', { promise, reason });
});

// Create logs directory if missing
const fs = require('fs');
const logDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Stream for Morgan (HTTP logging)
logger.stream = {
  write: (message) => logger.http(message.trim())
};

logger.info('Logger initialized', { env: process.env.NODE_ENV });

module.exports = logger;
