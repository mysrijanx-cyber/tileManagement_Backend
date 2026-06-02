// ═══════════════════════════════════════════════════════════════
// 🚨 GLOBAL ERROR HANDLER MIDDLEWARE
// ═══════════════════════════════════════════════════════════════

import logger from '../utils/logger.js';
import { errorResponse } from '../utils/response.js';

export const errorHandler = (err, req, res, next) => {
  logger.error('❌ Global error handler:', {
    error: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
  });
  
  // ✅ Razorpay errors
  if (err.error && err.error.description) {
    return errorResponse(res, err.error.description, err.statusCode || 500);
  }
  
  // ✅ Firebase errors - TYPE CHECK ADDED
  if (err.code && typeof err.code === 'string' && err.code.startsWith('auth/')) {
    return errorResponse(res, err.message, 401);
  }
  
  // ✅ Validation errors
  if (err.name === 'ValidationError') {
    return errorResponse(res, err.message, 400);
  }
  
  // ✅ Default error
  return errorResponse(
    res,
    err.message || 'Internal server error',
    err.statusCode || 500
  );
};
// ✅ 404 handler
export const notFoundHandler = (req, res) => {
  logger.warn(`⚠️ 404 - Route not found: ${req.method} ${req.originalUrl}`);
  errorResponse(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
};