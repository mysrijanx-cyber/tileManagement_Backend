// ═══════════════════════════════════════════════════════════════
// 💳 RAZORPAY SERVICE - ORDER & PAYMENT OPERATIONS
// ═══════════════════════════════════════════════════════════════

import crypto from 'crypto';
import razorpay from '../config/razorpay.config.js';
import config from '../config/env.config.js';
import logger from '../utils/logger.js';

class RazorpayService {
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CREATE RAZORPAY ORDER
  // ═══════════════════════════════════════════════════════════════
  
  async createOrder(amount, currency, receipt, notes) {
    try {
      logger.info('🔄 Creating Razorpay order...', {
        amount,
        currency,
        receipt,
      });
      
      const options = {
        amount: Math.round(amount * 100), // Convert to paise
        currency: currency || 'INR',
        receipt: receipt,
        notes: notes || {},
        payment_capture: 1, // Auto-capture payment
      };
      
      const order = await razorpay.orders.create(options);
      
      logger.info('✅ Razorpay order created successfully', {
        orderId: order.id,
        amount: order.amount,
      });
      
      return {
        success: true,
        order,
      };
      
    } catch (error) {
      logger.error('❌ Razorpay order creation failed:', error);
      return {
        success: false,
        error: error.error?.description || error.message,
      };
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ VERIFY PAYMENT SIGNATURE
  // ═══════════════════════════════════════════════════════════════
  
  verifyPaymentSignature(orderId, paymentId, signature) {
    try {
      logger.info('🔐 Verifying payment signature...', {
        orderId,
        paymentId,
      });
      
      const generatedSignature = crypto
        .createHmac('sha256', config.razorpay.keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      
      const isValid = generatedSignature === signature;
      
      if (isValid) {
        logger.info('✅ Payment signature verified successfully');
      } else {
        logger.error('❌ Payment signature verification failed');
      }
      
      return isValid;
      
    } catch (error) {
      logger.error('❌ Signature verification error:', error);
      return false;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ VERIFY WEBHOOK SIGNATURE
  // ═══════════════════════════════════════════════════════════════
  
  verifyWebhookSignature(payload, signature) {
    try {
      logger.info('🔐 Verifying webhook signature...');
      
      const generatedSignature = crypto
        .createHmac('sha256', config.razorpay.webhookSecret)
        .update(JSON.stringify(payload))
        .digest('hex');
      
      const isValid = generatedSignature === signature;
      
      if (isValid) {
        logger.info('✅ Webhook signature verified successfully');
      } else {
        logger.error('❌ Webhook signature verification failed');
      }
      
      return isValid;
      
    } catch (error) {
      logger.error('❌ Webhook signature verification error:', error);
      return false;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ FETCH PAYMENT DETAILS
  // ═══════════════════════════════════════════════════════════════
  
  async fetchPaymentDetails(paymentId) {
    try {
      logger.info(`📋 Fetching payment details for: ${paymentId}`);
      
      const payment = await razorpay.payments.fetch(paymentId);
      
      logger.info('✅ Payment details fetched', {
        id: payment.id,
        status: payment.status,
        method: payment.method,
      });
      
      return {
        success: true,
        payment,
      };
      
    } catch (error) {
      logger.error('❌ Failed to fetch payment details:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CREATE REFUND
  // ═══════════════════════════════════════════════════════════════
  
  async createRefund(paymentId, amount, notes) {
    try {
      logger.info(`💰 Creating refund for payment: ${paymentId}`, {
        amount,
      });
      
      const refund = await razorpay.payments.refund(paymentId, {
        amount: amount ? Math.round(amount * 100) : undefined, // Partial or full
        notes: notes || {},
      });
      
      logger.info('✅ Refund created successfully', {
        refundId: refund.id,
        amount: refund.amount,
      });
      
      return {
        success: true,
        refund,
      };
      
    } catch (error) {
      logger.error('❌ Refund creation failed:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

export default new RazorpayService();