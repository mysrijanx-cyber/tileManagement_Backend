// ═══════════════════════════════════════════════════════════════
// ✅ REQUEST VALIDATION MIDDLEWARE
// ═══════════════════════════════════════════════════════════════

import { body, validationResult } from 'express-validator';
import { errorResponse } from '../utils/response.js';

// ✅ Validation rules for creating order
export const validateCreateOrder = [
  body('planId')
    .notEmpty()
    .withMessage('Plan ID is required')
    .isString()
    .withMessage('Plan ID must be a string'),
  
  body('billingCycle')
    .optional()
    .isIn(['monthly', 'yearly'])
    .withMessage('Billing cycle must be monthly or yearly'),
];

// ✅ Validation rules for verifying payment
export const validateVerifyPayment = [
  body('paymentId')
    .notEmpty()
    .withMessage('Payment ID is required')
    .isString()
    .withMessage('Payment ID must be a string'),
  
  body('razorpay_order_id')
    .notEmpty()
    .withMessage('Razorpay order ID is required')
    .isString()
    .withMessage('Razorpay order ID must be a string'),
  
  body('razorpay_payment_id')
    .notEmpty()
    .withMessage('Razorpay payment ID is required')
    .isString()
    .withMessage('Razorpay payment ID must be a string'),
  
  body('razorpay_signature')
    .notEmpty()
    .withMessage('Razorpay signature is required')
    .isString()
    .withMessage('Razorpay signature must be a string'),
];

// ✅ Middleware to check validation results
export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => err.msg).join(', ');
    return errorResponse(res, errorMessages, 400);
  }
  
  next();
};