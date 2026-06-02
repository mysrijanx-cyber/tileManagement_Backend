// ═══════════════════════════════════════════════════════════════
// 🛣️ PAYMENT ROUTES
// ═══════════════════════════════════════════════════════════════

import express from 'express';
import paymentController from '../controllers/payment.controller.js';
import { verifyFirebaseToken } from '../middleware/auth.middleware.js';
import {
  validateCreateOrder,
  validateVerifyPayment,
  handleValidationErrors,
} from '../middleware/validation.middleware.js';

const router = express.Router();

// ═══════════════════════════════════════════════════════════════
// ✅ CREATE ORDER
// ═══════════════════════════════════════════════════════════════
// POST /api/payment/create-order
// Headers: { Authorization: Bearer <firebase_token> }
// Body: { planId, billingCycle }

router.post(
  '/create-order',
  verifyFirebaseToken,
  validateCreateOrder,
  handleValidationErrors,
  paymentController.createOrder
);

// ═══════════════════════════════════════════════════════════════
// ✅ VERIFY PAYMENT
// ═══════════════════════════════════════════════════════════════
// POST /api/payment/verify
// Headers: { Authorization: Bearer <firebase_token> }
// Body: { paymentId, razorpay_order_id, razorpay_payment_id, razorpay_signature }

router.post(
  '/verify',
  verifyFirebaseToken,
  validateVerifyPayment,
  handleValidationErrors,
  paymentController.verifyPayment
);

// ═══════════════════════════════════════════════════════════════
// ✅ GET PAYMENT STATUS
// ═══════════════════════════════════════════════════════════════
// GET /api/payment/:paymentId
// Headers: { Authorization: Bearer <firebase_token> }

router.get(
  '/:paymentId',
  verifyFirebaseToken,
  paymentController.getPaymentStatus
);

export default router;