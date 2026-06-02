// ═══════════════════════════════════════════════════════════════
// 🪝 WEBHOOK ROUTES
// ═══════════════════════════════════════════════════════════════

import express from 'express';
import webhookController from '../controllers/webhook.controller.js';

const router = express.Router();

// ═══════════════════════════════════════════════════════════════
// ✅ RAZORPAY WEBHOOK
// ═══════════════════════════════════════════════════════════════
// POST /api/webhook/razorpay
// Headers: { x-razorpay-signature }
// Body: { event, payload }
// NOTE: No authentication needed - signature verification used instead

router.post('/razorpay', webhookController.handleRazorpayWebhook);

export default router;