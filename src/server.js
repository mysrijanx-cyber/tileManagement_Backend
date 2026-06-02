// ═══════════════════════════════════════════════════════════════
// 🖥️ EXPRESS SERVER - MAIN ENTRY POINT
// ═══════════════════════════════════════════════════════════════

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import config from './config/env.config.js';
import paymentRoutes from './routes/payment.routes.js';
import webhookRoutes from './routes/webhook.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import logger from './utils/logger.js';

// ═══════════════════════════════════════════════════════════════
// ✅ INITIALIZE EXPRESS APP
// ═══════════════════════════════════════════════════════════════

const app = express();

// ═══════════════════════════════════════════════════════════════
// ✅ SECURITY MIDDLEWARE
// ═══════════════════════════════════════════════════════════════

// Helmet - Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// CORS - Allow frontend requests
const corsOptions = {
  origin: [
    config.frontendUrl,
    'http://localhost:5173',
    'http://localhost:3000',
    'https://your-production-domain.com', // ✅ Add your production domain
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-razorpay-signature'],
};

app.use(cors(corsOptions));

// Rate Limiting - Prevent abuse
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

// ═══════════════════════════════════════════════════════════════
// ✅ LOGGING MIDDLEWARE
// ═══════════════════════════════════════════════════════════════

if (config.nodeEnv === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// ═══════════════════════════════════════════════════════════════
// ✅ BODY PARSING MIDDLEWARE
// ═══════════════════════════════════════════════════════════════

// JSON parser (for most routes)
app.use(express.json({ limit: '10mb' }));

// URL-encoded parser
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ═══════════════════════════════════════════════════════════════
// ✅ HEALTH CHECK ENDPOINT
// ═══════════════════════════════════════════════════════════════

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is healthy',
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

// ═══════════════════════════════════════════════════════════════
// ✅ API INFO ENDPOINT
// ═══════════════════════════════════════════════════════════════

app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'TileVision Payment API',
    version: '1.0.0',
    environment: config.nodeEnv,
    endpoints: {
      payment: {
        createOrder: 'POST /api/payment/create-order',
        verifyPayment: 'POST /api/payment/verify',
        getStatus: 'GET /api/payment/:paymentId',
      },
      webhook: {
        razorpay: 'POST /api/webhook/razorpay',
      },
      health: 'GET /health',
    },
    documentation: 'See README.md for API documentation',
  });
});

// ═══════════════════════════════════════════════════════════════
// ✅ API ROUTES
// ═══════════════════════════════════════════════════════════════

app.use('/api/payment', paymentRoutes);
app.use('/api/webhook', webhookRoutes);

// ═══════════════════════════════════════════════════════════════
// ✅ ERROR HANDLING
// ═══════════════════════════════════════════════════════════════

// 404 handler - must be after all routes
app.use(notFoundHandler);

// Global error handler - must be last
app.use(errorHandler);

// ═══════════════════════════════════════════════════════════════
// ✅ START SERVER
// ═══════════════════════════════════════════════════════════════

const PORT = config.port;

app.listen(PORT, () => {
  logger.info('═══════════════════════════════════════════════════════');
  logger.info('🚀 TileVision Payment Backend Server Started');
  logger.info('═══════════════════════════════════════════════════════');
  logger.info(`✅ Environment: ${config.nodeEnv}`);
  logger.info(`✅ Server running on port: ${PORT}`);
  logger.info(`✅ Frontend URL: ${config.frontendUrl}`);
  logger.info(`✅ Razorpay Key ID: ${config.razorpay.keyId.substring(0, 15)}...`);
  logger.info(`✅ Firebase Project: ${config.firebase.projectId}`);
  logger.info('═══════════════════════════════════════════════════════');
  logger.info('📡 Available Endpoints:');
  logger.info(`   Health Check: http://localhost:${PORT}/health`);
  logger.info(`   API Info: http://localhost:${PORT}/api`);
  logger.info(`   Create Order: POST http://localhost:${PORT}/api/payment/create-order`);
  logger.info(`   Verify Payment: POST http://localhost:${PORT}/api/payment/verify`);
  logger.info(`   Webhook: POST http://localhost:${PORT}/api/webhook/razorpay`);
  logger.info('═══════════════════════════════════════════════════════');
});

// ═══════════════════════════════════════════════════════════════
// ✅ GRACEFUL SHUTDOWN
// ═══════════════════════════════════════════════════════════════

process.on('SIGTERM', () => {
  logger.info('🛑 SIGTERM signal received: closing HTTP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('🛑 SIGINT signal received: closing HTTP server');
  process.exit(0);
});

// ═══════════════════════════════════════════════════════════════
// ✅ UNHANDLED ERRORS
// ═══════════════════════════════════════════════════════════════

process.on('unhandledRejection', (reason, promise) => {
  logger.error('❌ Unhandled Rejection at:', { promise, reason });
});

process.on('uncaughtException', (error) => {
  logger.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

export default app;