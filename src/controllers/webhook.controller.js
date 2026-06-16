// ═══════════════════════════════════════════════════════════════
// 🪝 WEBHOOK CONTROLLER - RAZORPAY WEBHOOK HANDLER
// ═══════════════════════════════════════════════════════════════

import razorpayService from '../services/razorpay.service.js';
import firebaseService from '../services/firebase.service.js';
import { successResponse, errorResponse } from '../utils/response.js';
import logger from '../utils/logger.js';

class WebhookController {
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ HANDLE RAZORPAY WEBHOOK
  // ═══════════════════════════════════════════════════════════════
  
  async handleRazorpayWebhook(req, res) {
    try {
      const signature = req.headers['x-razorpay-signature'];
      const payload = req.body;
      
      logger.info('🪝 Webhook received', {
        event: payload.event,
        signature: signature ? 'Present' : 'Missing',
      });
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 1: Verify webhook signature
      // ═══════════════════════════════════════════════════════════
      
      if (!signature) {
        logger.warn('⚠️ Webhook signature missing');
        return errorResponse(res, 'Signature missing', 400);
      }
      
      const isValid = razorpayService.verifyWebhookSignature(payload, signature);
      
      if (!isValid) {
        logger.error('❌ Invalid webhook signature');
        return errorResponse(res, 'Invalid signature', 400);
      }
      
      logger.info('✅ Webhook signature verified');
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 2: Process webhook event
      // ═══════════════════════════════════════════════════════════
      
      const event = payload.event;
      const eventPayload = payload.payload;
      
      logger.info(`📨 Processing webhook event: ${event}`);
      
      // ✅ Log webhook event
      await firebaseService.logPaymentEvent({
        event: 'webhook_received',
        webhook_event: event,
        data: eventPayload,
      });
      
      // ✅ Handle different events
      switch (event) {
        case 'payment.captured':
          await this.handlePaymentCaptured(eventPayload);
          break;
          
        case 'payment.failed':
          await this.handlePaymentFailed(eventPayload);
          break;
          
        case 'order.paid':
          await this.handleOrderPaid(eventPayload);
          break;
          
        case 'refund.created':
          await this.handleRefundCreated(eventPayload);
          break;
          
        default:
          logger.info(`ℹ️ Unhandled webhook event: ${event}`);
      }
      
      // ✅ Always return 200 to acknowledge receipt
      return successResponse(res, { received: true }, 'Webhook processed');
      
    } catch (error) {
      logger.error('❌ Webhook processing error:', error);
      
      // ✅ Still return 200 to prevent Razorpay retries
      return successResponse(res, { received: true, error: error.message });
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ HANDLE PAYMENT CAPTURED
  // ═══════════════════════════════════════════════════════════════
  
  async handlePaymentCaptured(payload) {
    try {
      const payment = payload.payment.entity;
      
      logger.info('💰 Payment captured webhook', {
        payment_id: payment.id,
        order_id: payment.order_id,
        amount: payment.amount,
      });
      
      // ✅ Find payment in Firestore
      const snapshot = await firebaseService.db
        .collection('payments')
        .where('razorpay_order_id', '==', payment.order_id)
        .limit(1)
        .get();
      
      if (snapshot.empty) {
        logger.warn(`⚠️ Payment record not found for order: ${payment.order_id}`);
        return;
      }
      
      const paymentDoc = snapshot.docs[0];
      const paymentId = paymentDoc.id;
      
      // ✅ Update payment status (if not already updated)
      const currentStatus = paymentDoc.data().payment_status;
      
      if (currentStatus !== 'success') {
        await firebaseService.updatePaymentStatus(paymentId, {
          // payment_status: 'success',
          payment_status: 'completed',  // 👈 'success' ko hata kar 'completed' karo
        verified: true,
          razorpay_payment_id: payment.id,
          payment_method: payment.method,
          payment_captured: true,
          webhook_processed_at: new Date().toISOString(),
        });
        
        logger.info(`✅ Payment status updated via webhook: ${paymentId}`);
      } else {
        logger.info(`ℹ️ Payment already marked as success: ${paymentId}`);
      }
      
    } catch (error) {
      logger.error('❌ Handle payment captured error:', error);
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ HANDLE PAYMENT FAILED
  // ═══════════════════════════════════════════════════════════════
  
  async handlePaymentFailed(payload) {
    try {
      const payment = payload.payment.entity;
      
      logger.info('❌ Payment failed webhook', {
        payment_id: payment.id,
        order_id: payment.order_id,
        error: payment.error_description,
      });
      
      // ✅ Find payment in Firestore
      const snapshot = await firebaseService.db
        .collection('payments')
        .where('razorpay_order_id', '==', payment.order_id)
        .limit(1)
        .get();
      
      if (snapshot.empty) {
        logger.warn(`⚠️ Payment record not found for order: ${payment.order_id}`);
        return;
      }
      
      const paymentDoc = snapshot.docs[0];
      const paymentId = paymentDoc.id;
      
      // ✅ Update payment status
      await firebaseService.updatePaymentStatus(paymentId, {
        payment_status: 'failed',
        error_message: payment.error_description || 'Payment failed',
        error_code: payment.error_code,
        webhook_processed_at: new Date().toISOString(),
      });
      
      logger.info(`✅ Payment failure recorded: ${paymentId}`);
      
    } catch (error) {
      logger.error('❌ Handle payment failed error:', error);
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ HANDLE ORDER PAID
  // ═══════════════════════════════════════════════════════════════
  
  async handleOrderPaid(payload) {
    try {
      const order = payload.order.entity;
      
      logger.info('✅ Order paid webhook', {
        order_id: order.id,
        amount: order.amount,
      });
      
      // Additional processing if needed
      
    } catch (error) {
      logger.error('❌ Handle order paid error:', error);
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ HANDLE REFUND CREATED
  // ═══════════════════════════════════════════════════════════════
  
  async handleRefundCreated(payload) {
    try {
      const refund = payload.refund.entity;
      
      logger.info('💸 Refund created webhook', {
        refund_id: refund.id,
        payment_id: refund.payment_id,
        amount: refund.amount,
      });
      
      // ✅ Find payment and update
      const snapshot = await firebaseService.db
        .collection('payments')
        .where('razorpay_payment_id', '==', refund.payment_id)
        .limit(1)
        .get();
      
      if (!snapshot.empty) {
        const paymentId = snapshot.docs[0].id;
        
        await firebaseService.updatePaymentStatus(paymentId, {
          refund_status: 'refunded',
          refund_id: refund.id,
          refund_amount: refund.amount / 100,
          refunded_at: new Date().toISOString(),
        });
        
        logger.info(`✅ Refund recorded for payment: ${paymentId}`);
      }
      
    } catch (error) {
      logger.error('❌ Handle refund created error:', error);
    }
  }
}

export default new WebhookController();