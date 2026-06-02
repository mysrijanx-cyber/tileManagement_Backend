// ═══════════════════════════════════════════════════════════════
// 🔥 FIREBASE FIRESTORE SERVICE
// ═══════════════════════════════════════════════════════════════

import { db, FieldValue, Timestamp } from '../config/firebase.config.js';
import logger from '../utils/logger.js';

class FirebaseService {
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ GET PLAN BY ID
  // ═══════════════════════════════════════════════════════════════
  
  async getPlanById(planId) {
    try {
      logger.info(`📋 Fetching plan: ${planId}`);
      
      const planDoc = await db.collection('plans').doc(planId).get();
      
      if (!planDoc.exists) {
        logger.warn(`⚠️ Plan not found: ${planId}`);
        return null;
      }
      
      const plan = {
        id: planDoc.id,
        ...planDoc.data(),
      };
      
      logger.info(`✅ Plan fetched: ${plan.plan_name}`);
      
      return plan;
      
    } catch (error) {
      logger.error('❌ Error fetching plan:', error);
      throw error;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CREATE PAYMENT RECORD
  // ═══════════════════════════════════════════════════════════════
  
  async createPayment(paymentData) {
    try {
      logger.info('💾 Creating payment record...', {
        sellerId: paymentData.seller_id,
        amount: paymentData.amount,
      });
      
      const paymentRef = await db.collection('payments').add({
        ...paymentData,
        created_at: FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp(),
      });
      
      logger.info(`✅ Payment record created: ${paymentRef.id}`);
      
      return paymentRef.id;
      
    } catch (error) {
      logger.error('❌ Error creating payment record:', error);
      throw error;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ UPDATE PAYMENT STATUS
  // ═══════════════════════════════════════════════════════════════
  
  async updatePaymentStatus(paymentId, updates) {
    try {
      logger.info(`🔄 Updating payment: ${paymentId}`, updates);
      
      await db.collection('payments').doc(paymentId).update({
        ...updates,
        updated_at: FieldValue.serverTimestamp(),
      });
      
      logger.info(`✅ Payment updated successfully`);
      
      return true;
      
    } catch (error) {
      logger.error('❌ Error updating payment:', error);
      throw error;
    }
  }
  // ═══════════════════════════════════════════════════════════════
// ✅ UPDATE SUBSCRIPTION STATUS
// ═══════════════════════════════════════════════════════════════

async updateSubscriptionStatus(subscriptionId, updates) {
  try {
    logger.info(`🔄 Updating subscription: ${subscriptionId}`, updates);
    
    await db.collection('subscriptions').doc(subscriptionId).update({
      ...updates,
      updated_at: FieldValue.serverTimestamp(),
    });
    
    logger.info(`✅ Subscription updated successfully`);
    
    return true;
    
  } catch (error) {
    logger.error('❌ Error updating subscription:', error);
    throw error;
  }
}
  // ═══════════════════════════════════════════════════════════════
  // ✅ GET PAYMENT BY ID
  // ═══════════════════════════════════════════════════════════════
  
  async getPaymentById(paymentId) {
    try {
      logger.info(`📋 Fetching payment: ${paymentId}`);
      
      const paymentDoc = await db.collection('payments').doc(paymentId).get();
      
      if (!paymentDoc.exists) {
        logger.warn(`⚠️ Payment not found: ${paymentId}`);
        return null;
      }
      
      const payment = {
        id: paymentDoc.id,
        ...paymentDoc.data(),
      };
      
      logger.info(`✅ Payment fetched`);
      
      return payment;
      
    } catch (error) {
      logger.error('❌ Error fetching payment:', error);
      throw error;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CREATE SUBSCRIPTION
  // ═══════════════════════════════════════════════════════════════
  
  async createSubscription(subscriptionData) {
    try {
      logger.info('📝 Creating subscription...', {
        sellerId: subscriptionData.seller_id,
        planId: subscriptionData.plan_id,
      });
      
      const subscriptionRef = await db.collection('subscriptions').add({
        ...subscriptionData,
        created_at: FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp(),
      });
      
      logger.info(`✅ Subscription created: ${subscriptionRef.id}`);
      
      return subscriptionRef.id;
      
    } catch (error) {
      logger.error('❌ Error creating subscription:', error);
      throw error;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ GET ACTIVE SUBSCRIPTION
  // ═══════════════════════════════════════════════════════════════
  
  async getActiveSubscription(sellerId) {
    try {
      logger.info(`🔍 Checking active subscription for: ${sellerId}`);
      
      const snapshot = await db.collection('subscriptions')
        .where('seller_id', '==', sellerId)
        .where('status', '==', 'active')
        .orderBy('created_at', 'desc')
        .limit(1)
        .get();
      
      if (snapshot.empty) {
        logger.info(`ℹ️ No active subscription found`);
        return null;
      }
      
      const subscription = {
        id: snapshot.docs[0].id,
        ...snapshot.docs[0].data(),
      };
      
      logger.info(`✅ Active subscription found: ${subscription.id}`);
      
      return subscription;
      
    } catch (error) {
      logger.error('❌ Error fetching active subscription:', error);
      throw error;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ LOG PAYMENT EVENT
  // ═══════════════════════════════════════════════════════════════
  
  async logPaymentEvent(eventData) {
    try {
      await db.collection('payment_logs').add({
        ...eventData,
        timestamp: FieldValue.serverTimestamp(),
      });
      
      logger.info(`📝 Payment event logged: ${eventData.event}`);
      
    } catch (error) {
      logger.error('❌ Error logging payment event:', error);
      // Non-critical, don't throw
    }
  }
}

export default new FirebaseService();