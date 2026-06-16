// ═══════════════════════════════════════════════════════════════
// 🎮 PAYMENT CONTROLLER - HTTP REQUEST HANDLERS
// ═══════════════════════════════════════════════════════════════

import razorpayService from '../services/razorpay.service.js';
import firebaseService from '../services/firebase.service.js';
import subscriptionService from '../services/subscription.service.js';
import { successResponse, errorResponse } from '../utils/response.js';
import logger from '../utils/logger.js';
import config from '../config/env.config.js';

class PaymentController {
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CREATE ORDER
  // ═══════════════════════════════════════════════════════════════
  
  async createOrder(req, res, next) {
    try {
      const { planId, billingCycle } = req.body;
      const sellerId = req.user.uid;
      const sellerEmail = req.user.email;
      
      logger.info('🛒 Create order request received', {
        sellerId,
        sellerEmail,
        planId,
        billingCycle,
      });
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 1: Fetch plan details
      // ═══════════════════════════════════════════════════════════
      
      const plan = await firebaseService.getPlanById(planId);
      
      if (!plan) {
        logger.warn(`⚠️ Plan not found: ${planId}`);
        return errorResponse(res, 'Plan not found', 404);
      }
      
      if (!plan.is_active) {
        logger.warn(`⚠️ Inactive plan selected: ${planId}`);
        return errorResponse(res, 'This plan is not available for purchase', 400);
      }
      
      logger.info(`✅ Plan found: ${plan.plan_name} - ₹${plan.price}`);
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 2: Check subscription eligibility
      // ═══════════════════════════════════════════════════════════
      
      const eligibility = await subscriptionService.validateSubscriptionEligibility(
        sellerId,
        planId
      );
      
      if (!eligibility.eligible) {
        logger.warn(`⚠️ Subscription not eligible: ${eligibility.reason}`);
        return errorResponse(res, eligibility.reason, 400);
      }
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 3: Create payment record in Firestore
      // ═══════════════════════════════════════════════════════════
      
      const receiptId = `rcpt_${Date.now()}_${sellerId.substring(0, 8)}`;
      
      const paymentData = {
        seller_id: sellerId,
        seller_email: sellerEmail,
        plan_id: planId,
        plan_name: plan.plan_name,
        amount: plan.price,
        currency: plan.currency || 'INR',
        billing_cycle: billingCycle || plan.billing_cycle,
        payment_status: 'pending',
        razorpay_receipt: receiptId,
        razorpay_order_id: null,
        razorpay_payment_id: null,
        razorpay_signature: null,
      };
      
      const paymentId = await firebaseService.createPayment(paymentData);
      
      logger.info(`✅ Payment record created: ${paymentId}`);
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 4: Create Razorpay order
      // ═══════════════════════════════════════════════════════════
      
      const orderResult = await razorpayService.createOrder(
        plan.price,
        plan.currency || 'INR',
        receiptId,
        {
          payment_id: paymentId,
          seller_id: sellerId,
          plan_id: planId,
          plan_name: plan.plan_name,
        }
      );
      
      if (!orderResult.success) {
        logger.error('❌ Razorpay order creation failed:', orderResult.error);
        
        // Update payment status
        await firebaseService.updatePaymentStatus(paymentId, {
          payment_status: 'failed',
          error_message: orderResult.error,
        });
        
        return errorResponse(res, orderResult.error, 500);
      }
      
      const razorpayOrder = orderResult.order;
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 5: Update payment with order ID
      // ═══════════════════════════════════════════════════════════
      
      await firebaseService.updatePaymentStatus(paymentId, {
        razorpay_order_id: razorpayOrder.id,
      });
      
      logger.info(`✅ Razorpay order created: ${razorpayOrder.id}`);
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 6: Log event
      // ═══════════════════════════════════════════════════════════
      
      await firebaseService.logPaymentEvent({
        payment_id: paymentId,
        event: 'order_created',
        razorpay_order_id: razorpayOrder.id,
        seller_id: sellerId,
        plan_id: planId,
        amount: plan.price,
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      });
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 7: Return response for frontend
      // ═══════════════════════════════════════════════════════════
      
      return successResponse(res, {
        paymentId,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        receipt: razorpayOrder.receipt,
        
        // Checkout options for frontend
        checkoutOptions: {
          key: config.razorpay.keyId,
          amount: razorpayOrder.amount,
          currency: razorpayOrder.currency,
          name: plan.plan_name,
          description: `${plan.plan_name} - ${plan.billing_cycle}`,
          order_id: razorpayOrder.id,
          prefill: {
            email: sellerEmail,
          },
          theme: {
            color: '#9333ea', // Purple
          },
        },
      }, 'Order created successfully', 201);
      
    } catch (error) {
      logger.error('❌ Create order error:', error);
      next(error);
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ VERIFY PAYMENT
  // ═══════════════════════════════════════════════════════════════
  
  async verifyPayment(req, res, next) {
    try {
      const {
        paymentId,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      } = req.body;
      
      const sellerId = req.user.uid;
      
      logger.info('🔐 Verify payment request received', {
        sellerId,
        paymentId,
        razorpay_order_id,
        razorpay_payment_id,
      });
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 1: Fetch payment record
      // ═══════════════════════════════════════════════════════════
      
      const payment = await firebaseService.getPaymentById(paymentId);
      
      if (!payment) {
        logger.warn(`⚠️ Payment not found: ${paymentId}`);
        return errorResponse(res, 'Payment record not found', 404);
      }
      
      // ✅ Verify ownership
      if (payment.seller_id !== sellerId) {
        logger.warn(`⚠️ Unauthorized payment verification attempt`);
        return errorResponse(res, 'Unauthorized', 403);
      }
      
      // ✅ Check if already verified
      if (payment.payment_status === 'success') {
        logger.warn(`⚠️ Payment already verified: ${paymentId}`);
        return errorResponse(res, 'Payment already verified', 400);
      }
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 2: Verify signature
      // ═══════════════════════════════════════════════════════════
      
      const isValidSignature = razorpayService.verifyPaymentSignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
      );
      
      if (!isValidSignature) {
        logger.error('❌ Invalid payment signature');
        
        // Update payment status
        await firebaseService.updatePaymentStatus(paymentId, {
          payment_status: 'failed',
          error_message: 'Invalid payment signature',
          razorpay_payment_id,
        });
        
        return errorResponse(res, 'Payment verification failed - Invalid signature', 400);
      }
      
      logger.info('✅ Payment signature verified');
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 3: Fetch payment details from Razorpay
      // ═══════════════════════════════════════════════════════════
      
      const paymentDetailsResult = await razorpayService.fetchPaymentDetails(
        razorpay_payment_id
      );
      
      if (!paymentDetailsResult.success) {
        logger.error('❌ Failed to fetch payment details from Razorpay');
        return errorResponse(res, 'Failed to verify payment details', 500);
      }
      
      const razorpayPayment = paymentDetailsResult.payment;
      
      logger.info('✅ Payment details fetched from Razorpay', {
        status: razorpayPayment.status,
        method: razorpayPayment.method,
      });
      
      // ✅ Check payment status
      if (razorpayPayment.status !== 'captured' && razorpayPayment.status !== 'authorized') {
        logger.warn(`⚠️ Payment not successful. Status: ${razorpayPayment.status}`);
        
        await firebaseService.updatePaymentStatus(paymentId, {
          payment_status: 'failed',
          error_message: `Payment ${razorpayPayment.status}`,
          razorpay_payment_id,
          razorpay_signature,
        });
        
        return errorResponse(res, `Payment ${razorpayPayment.status}`, 400);
      }
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 4: Update payment status
      // ═══════════════════════════════════════════════════════════
      
      await firebaseService.updatePaymentStatus(paymentId, {
        // payment_status: 'success',
        payment_status: 'completed',  // 👈 'success' ko hata kar 'completed' karo
        verified: true,
        razorpay_payment_id,
        razorpay_signature,
        payment_method: razorpayPayment.method,
        payment_captured: razorpayPayment.captured,
        payment_verified_at: new Date().toISOString(),
      });
      
      logger.info('✅ Payment status updated to success');
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 5: Fetch plan details
      // ═══════════════════════════════════════════════════════════
      
      const plan = await firebaseService.getPlanById(payment.plan_id);
      
      if (!plan) {
        logger.error(`❌ Plan not found: ${payment.plan_id}`);
        return errorResponse(res, 'Plan not found', 404);
      }
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 6: Create subscription
      // ═══════════════════════════════════════════════════════════
      
      const subscriptionResult = await subscriptionService.createSubscriptionFromPayment(
        payment,
        plan
      );
      
      if (!subscriptionResult.success) {
        logger.error('❌ Subscription creation failed:', subscriptionResult.error);
        return errorResponse(res, 'Payment verified but subscription creation failed', 500);
      }
      
      logger.info(`✅ Subscription created: ${subscriptionResult.subscriptionId}`);
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 7: Log event
      // ═══════════════════════════════════════════════════════════
      
      await firebaseService.logPaymentEvent({
        payment_id: paymentId,
        event: 'payment_verified',
        razorpay_payment_id,
        subscription_id: subscriptionResult.subscriptionId,
        seller_id: sellerId,
        plan_id: payment.plan_id,
        amount: payment.amount,
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      });
      
      // ═══════════════════════════════════════════════════════════
      // ✅ STEP 8: Return success response
      // ═══════════════════════════════════════════════════════════
      
      return successResponse(res, {
        paymentId,
        subscriptionId: subscriptionResult.subscriptionId,
        subscription: subscriptionResult.subscription,
        payment: {
          amount: payment.amount,
          currency: payment.currency,
          method: razorpayPayment.method,
          status: 'success',
        },
      }, 'Payment verified and subscription activated successfully');
      
    } catch (error) {
      logger.error('❌ Verify payment error:', error);
      next(error);
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ GET PAYMENT STATUS
  // ═══════════════════════════════════════════════════════════════
  
  async getPaymentStatus(req, res, next) {
    try {
      const { paymentId } = req.params;
      const sellerId = req.user.uid;
      
      logger.info(`📋 Get payment status: ${paymentId}`);
      
      const payment = await firebaseService.getPaymentById(paymentId);
      
      if (!payment) {
        return errorResponse(res, 'Payment not found', 404);
      }
      
      // ✅ Verify ownership
      if (payment.seller_id !== sellerId) {
        return errorResponse(res, 'Unauthorized', 403);
      }
      
      return successResponse(res, {
        payment: {
          id: payment.id,
          status: payment.payment_status,
          amount: payment.amount,
          currency: payment.currency,
          plan_name: payment.plan_name,
          created_at: payment.created_at,
          razorpay_order_id: payment.razorpay_order_id,
          razorpay_payment_id: payment.razorpay_payment_id,
        },
      });
      
    } catch (error) {
      logger.error('❌ Get payment status error:', error);
      next(error);
    }
  }
}

export default new PaymentController();