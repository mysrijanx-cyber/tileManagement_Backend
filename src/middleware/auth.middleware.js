

import crypto from 'crypto';
import { errorResponse } from '../utils/response.js';
import logger from '../utils/logger.js';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
};

const verifyCustomJwt = (token) => {
  try {
    const JWT_SECRET = getJwtSecret();

    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid token format');
    }

    const [headerEncoded, payloadEncoded, signature] = parts;
    if (!headerEncoded || !payloadEncoded || !signature) {
      throw new Error('Invalid token structure');
    }

    // Calculate expected signature
    const expectedSignature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${headerEncoded}.${payloadEncoded}`)
      .digest('hex');

    // Verify signature
    if (signature !== expectedSignature) {
      throw new Error('Invalid token signature');
    }

    // Decode payload
    let payload;
    try {
      const decodedPayload = Buffer.from(payloadEncoded, 'base64').toString('utf8');
      payload = JSON.parse(decodedPayload);
    } catch (parseErr) {
      logger.error('❌ Payload decode error:', parseErr.message);
      throw new Error('Invalid token payload');
    }

    if (!payload || typeof payload !== 'object') {
      throw new Error('Invalid token payload');
    }

    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || typeof payload.exp !== 'number') {
      throw new Error('Token expiration missing');
    }

    if (payload.exp < now) {
      throw new Error('Token expired');
    }

    return payload;
  } catch (err) {
    logger.error('❌ JWT verification error:', err.message);
    throw err;
  }
};

export const verifyFirebaseToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    logger.info('🔐 Auth Check Started');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.warn('❌ Missing or malformed Authorization header');
      return errorResponse(res, 'No authentication token provided', 401);
    }

    const token = authHeader.split('Bearer ')[1];
    if (!token) {
      logger.warn('❌ Empty token in Authorization header');
      return errorResponse(res, 'Invalid authentication token', 401);
    }

    logger.info('🔑 Token received (length):', token.length);
    logger.info('🔑 Token preview:', `${token.substring(0, 20)}...`);

    const decodedToken = verifyCustomJwt(token);

    logger.info('✅ Token decoded successfully:', {
      user_id: decodedToken.user_id,
      email: decodedToken.email,
      role: decodedToken.role,
      iat: decodedToken.iat,
      exp: decodedToken.exp,
    });

    req.user = {
      uid: decodedToken.user_id,
      email: decodedToken.email,
      role: decodedToken.role || 'seller',
      permissions: decodedToken.permissions || [],
      user_id: decodedToken.user_id,
    };

    logger.info(`✅ User authenticated: ${req.user.email} (${req.user.role})`);
    next();
  } catch (error) {
    logger.error('❌ Authentication failed:', error.message);

    if (error.message === 'Token expired') {
      return errorResponse(res, 'Token expired. Please login again.', 401);
    }

    return errorResponse(res, 'Invalid authentication token', 401);
  }
};

export const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, 'User not authenticated', 401);
    }
    
    if (!allowedRoles.includes(req.user.role)) {
      logger.warn(`⚠️ Access denied for ${req.user.email}`);
      return errorResponse(res, 'Access denied. Insufficient permissions.', 403);
    }
    
    next();
  };
};