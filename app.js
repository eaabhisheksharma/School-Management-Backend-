// // app.js - PRODUCTION READY (Fixed sync + all issues)
// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const helmet = require('helmet');
// const morgan = require('morgan');
// const path = require('path');

// // Core services
// const { sequelize } = require('./config/database');
// const models = require('./models');  // Load models first
// const { initRedis } = require('./config/redis');
// const logger = require('./utils/logger');
// const apiRouter = require('./routes');

// // Error handlers
// const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
// const rateLimit = require('./middleware/rateLimit');

// const app = express();

// // ========== MIDDLEWARE (Security First) ==========

// // 1. Security headers
// app.use(helmet({
//   contentSecurityPolicy: {
//     directives: {
//       defaultSrc: ["'self'"],
//       styleSrc: ["'self'", "'unsafe-inline'"],
//       scriptSrc: ["'self'"]
//     }
//   }
// }));

// // 2. CORS
// app.use(cors({
//   origin: process.env.NODE_ENV === 'production' 
//     ? [ `https://${process.env.APP_DOMAIN}`, `https://*.${process.env.APP_DOMAIN}` ]
//     : true,
//   credentials: true,
//   allowedHeaders: ['Content-Type', 'Authorization']
// }));

// // 3. Global rate limiting
// app.use(rateLimit.globalRateLimit);

// // 4. Body parsing
// app.use(express.json({ limit: '10mb' }));
// app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// // 5. Logging
// app.use(morgan('combined', { stream: logger.stream }));

// // ========== MODELS LOADED GLOBALLY ==========
// app.locals.models = models;
// console.log('✅ Models available globally:', Object.keys(models).filter(k => k !== 'sequelize' && k !== 'Sequelize'));

// // ========== HEALTH CHECK ==========
// app.get('/health', (req, res) => {
//   res.status(200).json({
//     status: 'OK',
//     timestamp: new Date().toISOString(),
//     uptime: process.uptime(),
//     env: process.env.NODE_ENV,
//     version: '1.0.0',
//     dbConnected: true,
//     models: Object.keys(models).length - 2  // Exclude sequelize/Sequelize
//   });
// });

// // ========== PUBLIC ROUTES ==========
// app.get('/public/plans', (req, res) => {
//   const { getPublicPlans } = require('./config/plans');
//   res.json({
//     success: true,
//     data: getPublicPlans()
//   });
// });

// // ========== API ROUTES ==========
// app.use('/api', apiRouter);

// // ========== STATIC FILES (Production) ==========
// if (process.env.NODE_ENV === 'production') {
//   app.use(express.static(path.join(__dirname, 'public')));
//   app.get('*', (req, res) => {
//     res.sendFile(path.join(__dirname, 'public', 'index.html'));
//   });
// }

// // ========== ERROR HANDLERS (MUST BE LAST) ==========
// app.use(notFoundHandler);
// app.use(errorHandler);

// // ========== SERVER STARTUP ==========
// const startServer = async () => {
//   try {
//     // 1. Database connection & sync
//     await sequelize.authenticate();
//     logger.info('✅ Database connected');

//     // FIXED SYNC - Safe for all environments
//     if (process.env.NODE_ENV === 'development') {
//       console.log('🔄 Development sync (force:true)...');
//       await sequelize.sync({ force: true });  // Clean start for dev
//       logger.info('✅ Dev database recreated');
//     } else {
//       console.log('🔄 Production sync (safe)...');
//       await sequelize.sync({ alter: false });  // Safe for prod
//       logger.info('✅ Production tables verified');
//     }

//     // 2. Redis (optional)
//     await initRedis().catch(err => logger.warn('Redis unavailable:', err.message));
//     logger.info('✅ Redis ready');

//     // 3. Start server
//     const PORT = process.env.PORT || 5000;
//     const server = app.listen(PORT, '0.0.0.0', () => {
//       logger.info(`🚀 Server running → http://localhost:${PORT}`);
//       logger.info(`📱 Health: http://localhost:${PORT}/health`);
//       logger.info(`🌐 Env: ${process.env.NODE_ENV}`);
//     });

//     // Graceful shutdown
//     const gracefulShutdown = () => {
//       logger.info('🛑 Shutting down gracefully...');
//       server.close(() => {
//         logger.info('✅ Process terminated');
//         sequelize.close();
//         process.exit(0);
//       });
//     };

//     process.on('SIGTERM', gracefulShutdown);
//     process.on('SIGINT', gracefulShutdown);

//   } catch (error) {
//     logger.error('💥 Failed to start server:', {
//       message: error.message,
//       stack: error.stack
//     });
//     process.exit(1);
//   }
// };

// // Error handling
// process.on('uncaughtException', (error) => {
//   logger.error('💥 Uncaught Exception:', error);
//   process.exit(1);
// });

// process.on('unhandledRejection', (error) => {
//   logger.error('💥 Unhandled Rejection:', error);
//   process.exit(1);
// });

// // Start!
// startServer();

// module.exports = app;


// // app.js - PRODUCTION READY
// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const helmet = require('helmet');
// const morgan = require('morgan');
// const path = require('path');

// // Core services
// const { sequelize } = require('./config/database');
// const models = require('./models');
// const { initRedis } = require('./config/redis');
// const logger = require('./utils/logger');

// // Error handlers
// const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
// const rateLimit = require('./middleware/rateLimit');

// const app = express();

// // ========== MIDDLEWARE (Security First) ==========

// // 1. Security headers
// app.use(helmet({
//   contentSecurityPolicy: {
//     directives: {
//       defaultSrc: ["'self'"],
//       styleSrc: ["'self'", "'unsafe-inline'"],
//       scriptSrc: ["'self'"]
//     }
//   }
// }));

// // 2. CORS
// app.use(cors({
//   origin: process.env.NODE_ENV === 'production'
//     ? [`https://${process.env.APP_DOMAIN}`, `https://*.${process.env.APP_DOMAIN}`]
//     : true,
//   credentials: true,
//   allowedHeaders: ['Content-Type', 'Authorization']
// }));

// // 3. Global rate limiting
// app.use(rateLimit.globalRateLimit);

// // 4. Body parsing
// app.use(express.json({ limit: '10mb' }));
// app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// // 5. Logging
// app.use(morgan('combined', { stream: logger.stream }));

// // ========== MODELS LOADED GLOBALLY ==========
// app.locals.models = models;
// console.log(
//   '✅ Models available globally:',
//   Object.keys(models).filter(k => k !== 'sequelize' && k !== 'Sequelize')
// );

// // ========== HEALTH CHECK ==========
// app.get('/health', (req, res) => {
//   res.status(200).json({
//     status: 'OK',
//     timestamp: new Date().toISOString(),
//     uptime: process.uptime(),
//     env: process.env.NODE_ENV,
//     version: '1.0.0',
//     dbConnected: true,
//     models: Object.keys(models).length - 2
//   });
// });

// // ========== PUBLIC ROUTES ==========
// app.get('/public/plans', (req, res) => {
//   const { getPublicPlans } = require('./config/plans');
//   res.json({
//     success: true,
//     data: getPublicPlans()
//   });
// });

// // ========== API ROUTES ==========
// // Loaded AFTER Redis/DB are ready inside startServer()
// // so we import the router here but mount after init
// const mountRoutes = () => {
//   const apiRouter = require('./routes');
//   app.use('/api', apiRouter);
//   logger.info('✅ API routes mounted');
// };

// // ========== STATIC FILES (Production) ==========
// const mountStaticFiles = () => {
//   if (process.env.NODE_ENV === 'production') {
//     app.use(express.static(path.join(__dirname, 'public')));
//     app.get('*', (req, res) => {
//       res.sendFile(path.join(__dirname, 'public', 'index.html'));
//     });
//   }
// };

// // ========== ERROR HANDLERS ==========
// // Registered AFTER routes are mounted (called inside startServer)
// const mountErrorHandlers = () => {
//   app.use(notFoundHandler);
//   app.use(errorHandler);
// };

// // ========== SERVER STARTUP ==========
// const startServer = async () => {
//   try {
//     // STEP 1 — Database connection
//     await sequelize.authenticate();
//     logger.info('✅ Database connected');

//     // STEP 2 — Database sync
//     if (process.env.NODE_ENV === 'development') {
//       logger.info('🔄 Development sync (force: true)...');
//       await sequelize.sync({ force: true });
//       logger.info('✅ Dev database recreated');
//     } else {
//       logger.info('🔄 Production sync (safe)...');
//       await sequelize.sync({ alter: false });
//       logger.info('✅ Production tables verified');
//     }

//     // STEP 3 — Redis initialization (MUST happen before routes use tenant middleware)
//     try {
//       await initRedis();
//       logger.info('✅ Redis initialized and ready');
//     } catch (redisErr) {
//       // In production, treat Redis failure as fatal if tenant middleware depends on it
//       if (process.env.NODE_ENV === 'production') {
//         logger.error('💥 Redis failed in production — aborting startup:', redisErr.message);
//         process.exit(1);
//       } else {
//         logger.warn('⚠️  Redis unavailable in dev — tenant caching disabled:', redisErr.message);
//       }
//     }

//     // STEP 4 — Mount routes (AFTER Redis is ready, so tenant middleware works)
//     mountRoutes();

//     // STEP 5 — Mount static files
//     mountStaticFiles();

//     // STEP 6 — Mount error handlers (must be last)
//     mountErrorHandlers();

//     // STEP 7 — Start HTTP server
//     const PORT = process.env.PORT || 5000;
//     const server = app.listen(PORT, '0.0.0.0', () => {
//       logger.info(`🚀 Server running  → http://localhost:${PORT}`);
//       logger.info(`📱 Health check   → http://localhost:${PORT}/health`);
//       logger.info(`🌐 Environment    → ${process.env.NODE_ENV}`);
//     });

//     // Graceful shutdown
//     const gracefulShutdown = (signal) => {
//       logger.info(`🛑 ${signal} received — shutting down gracefully...`);
//       server.close(async () => {
//         await sequelize.close();
//         logger.info('✅ DB connection closed');
//         logger.info('✅ Server shut down cleanly');
//         process.exit(0);
//       });
//     };

//     process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
//     process.on('SIGINT',  () => gracefulShutdown('SIGINT'));

//   } catch (error) {
//     logger.error('💥 Failed to start server:', {
//       message: error.message,
//       stack: error.stack
//     });
//     process.exit(1);
//   }
// };

// // ========== GLOBAL ERROR SAFETY NET ==========
// process.on('uncaughtException', (error) => {
//   logger.error('💥 Uncaught Exception:', error);
//   process.exit(1);
// });

// process.on('unhandledRejection', (error) => {
//   logger.error('💥 Unhandled Rejection:', error);
//   process.exit(1);
// });

// // Start!
// startServer();

// module.exports = app;



//Program Change 

//app.js - PRODUCTION READY (Fixed sync + all issues)

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

// Core services
const { sequelize } = require('./config/database');
const models = require('./models');
const { initRedis } = require('./config/redis');
const logger = require('./utils/logger');

// Error handlers
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const rateLimit = require('./middleware/rateLimit');

// Middleware imports
const { identifyTenant } = require('./middleware/tenant');
const authenticateJWT = require('./middleware/auth');

const app = express();

// ========== MIDDLEWARE (Security First) ==========

// 1. Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"]
    }
  }
}));

// 2. CORS
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? [`https://${process.env.APP_DOMAIN}`, `https://*.${process.env.APP_DOMAIN}`]
    : true,
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// 3. Global rate limiting
app.use(rateLimit.globalRateLimit);

// 4. Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 5. Logging
app.use(morgan('combined', { stream: logger.stream }));

// ========== MODELS LOADED GLOBALLY ==========
app.locals.models = models;
console.log(
  '✅ Models available globally:',
  Object.keys(models).filter(k => k !== 'sequelize' && k !== 'Sequelize')
);

// ========== HEALTH CHECK ==========
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    env: process.env.NODE_ENV,
    version: '1.0.0',
    dbConnected: true,
    models: Object.keys(models).length - 2
  });
});

// ========== PUBLIC ROUTES (Global, No Tenant/Auth) ==========
app.get('/public/plans', (req, res) => {
  const { getPublicPlans } = require('./config/plans');
  res.json({
    success: true,
    data: getPublicPlans()
  });
});

// ========== API ROUTES ==========
const mountRoutes = () => {
  // PUBLIC AUTH ROUTES (No tenant, no auth)
  const authRoutes = require('./routes/auth');
  app.use('/api/auth', authRoutes);
  logger.info('✅ Public auth routes mounted');

  // SUPER ADMIN ROUTES (No tenant, auth required)
  const superAdminRoutes = require('./routes/superadmin');
  app.use('/api/super-admin', authenticateJWT, superAdminRoutes);
  logger.info('✅ Super admin routes mounted');

  // PRINCIPAL ROUTES (Tenant + auth required)
  const principalRoutes = require('./routes/principal');
  app.use('/api/principal', identifyTenant, authenticateJWT, principalRoutes);
  logger.info('✅ Principal routes mounted');

  // SCHOOL ROUTES (Tenant + auth required)
  const schoolRoutes = require('./routes/school');
  app.use('/api/schools', identifyTenant, authenticateJWT, schoolRoutes);
  logger.info('✅ School routes mounted');

  // STUDENT ROUTES (Tenant + auth required)
  const studentRoutes = require('./routes/student');
  app.use('/api/students', identifyTenant, authenticateJWT, studentRoutes);
  logger.info('✅ Student routes mounted');

  // TEACHER ROUTES (Tenant + auth required)
  const teacherRoutes = require('./routes/teacher');
  app.use('/api/teachers', identifyTenant, authenticateJWT, teacherRoutes);
  logger.info('✅ Teacher routes mounted');

  // PARENT ROUTES (Tenant + auth required)
  const parentRoutes = require('./routes/parent');
  app.use('/api/parents', identifyTenant, authenticateJWT, parentRoutes);
  logger.info('✅ Parent routes mounted');

  // NOTICES ROUTES (Tenant + auth required)
  const noticeRoutes = require('./routes/notices');
  app.use('/api/notices', identifyTenant, authenticateJWT, noticeRoutes);
  logger.info('✅ Notice routes mounted');

  // UPLOAD ROUTES (Tenant + auth required)
  const uploadRoutes = require('./routes/upload');
  app.use('/api/uploads', identifyTenant, authenticateJWT, uploadRoutes);
  logger.info('✅ Upload routes mounted');

  // WEBHOOKS (No tenant, no auth)
  const webhookRoutes = require('./routes/webhooks');
  app.use('/api/webhooks', webhookRoutes);
  logger.info('✅ Webhook routes mounted');

  logger.info('✅ All API routes mounted');
};

// ========== STATIC FILES (Production) ==========
const mountStaticFiles = () => {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, 'public')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });
  }
};

// ========== ERROR HANDLERS (Last) ==========
const mountErrorHandlers = () => {
  app.use(notFoundHandler);
  app.use(errorHandler);
};

// ========== SERVER STARTUP ==========
const startServer = async () => {
  try {
    // STEP 1 — Database connection
    await sequelize.authenticate();
    logger.info('✅ Database connected');

    // STEP 2 — Database sync (never use force:true — use migrations instead)
    await sequelize.sync({ alter: false });
    logger.info('✅ Database tables verified');

    // STEP 3 — Redis initialization (MUST happen before routes use tenant middleware)
    try {
      await initRedis();
      logger.info('✅ Redis initialized and ready');
    } catch (redisErr) {
      if (process.env.NODE_ENV === 'production') {
        logger.error('💥 Redis failed in production — aborting startup:', redisErr.message);
        process.exit(1);
      } else {
        logger.warn('⚠️  Redis unavailable in dev — tenant caching disabled:', redisErr.message);
      }
    }

    // STEP 4 — Mount routes (AFTER Redis is ready)
    mountRoutes();

    // STEP 5 — Mount static files
    mountStaticFiles();

    // STEP 6 — Mount error handlers (must be last)
    mountErrorHandlers();

    // STEP 7 — Start HTTP server
    const PORT = process.env.PORT || 5000;
    const server = app.listen(PORT, '0.0.0.0', () => {
      logger.info(`🚀 Server running  → http://localhost:${PORT}`);
      logger.info(`📱 Health check   → http://localhost:${PORT}/health`);
      logger.info(`🌐 Environment    → ${process.env.NODE_ENV}`);
    });

    // Graceful shutdown
    const gracefulShutdown = (signal) => {
      logger.info(`🛑 ${signal} received — shutting down gracefully...`);
      server.close(async () => {
        await sequelize.close();
        logger.info('✅ DB connection closed');
        logger.info('✅ Server shut down cleanly');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    logger.error('💥 Failed to start server:', {
      message: error.message,
      stack: error.stack
    });
    process.exit(1);
  }
};

// ========== GLOBAL ERROR SAFETY NET ==========
process.on('uncaughtException', (error) => {
  logger.error('💥 Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  logger.error('💥 Unhandled Rejection:', error);
  process.exit(1);
});

// Start!
startServer();

module.exports = app;