// ═══════════════════════════════════════════════════════════════
// 📅 SUBSCRIPTION SERVICE - BUSINESS LOGIC
// ═══════════════════════════════════════════════════════════════

import firebaseService from './firebase.service.js';
import logger from '../utils/logger.js';

class SubscriptionService {
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CALCULATE SUBSCRIPTION DATES
  // ═══════════════════════════════════════════════════════════════
  
  calculateSubscriptionDates(plan) {
    const now = new Date();
    const startDate = now;
    const endDate = new Date(now);
    
    // ✅ Calculate end date based on validity
    const duration = plan.validity_duration || 30;
    const unit = plan.validity_unit || 'days';
    
    switch (unit) {
      case 'minutes':
        endDate.setMinutes(endDate.getMinutes() + duration);
        break;
      case 'hours':
        endDate.setHours(endDate.getHours() + duration);
        break;
      case 'days':
        endDate.setDate(endDate.getDate() + duration);
        break;
      case 'months':
        endDate.setMonth(endDate.getMonth() + duration);
        break;
      case 'years':
        endDate.setFullYear(endDate.getFullYear() + duration);
        break;
      default:
        endDate.setDate(endDate.getDate() + duration);
    }
    
    logger.info(`📅 Subscription dates calculated:`, {
      duration: `${duration} ${unit}`,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
    
    return { startDate, endDate };
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CREATE SUBSCRIPTION AFTER SUCCESSFUL PAYMENT
  // ═══════════════════════════════════════════════════════════════
  
  // async createSubscriptionFromPayment(payment, plan) {
  //   try {
  //     logger.info('📝 Creating subscription from payment...', {
  //       paymentId: payment.id,
  //       sellerId: payment.seller_id,
  //       planName: plan.plan_name,
  //     });
      
  //     // ✅ Check if seller already has active subscription
  //     const existingSub = await firebaseService.getActiveSubscription(payment.seller_id);
      
  //     if (existingSub) {
  //       logger.warn(`⚠️ Seller already has active subscription: ${existingSub.id}`);
  //       // Optionally: extend existing subscription or upgrade
  //     }
      
  //     // ✅ Calculate dates
  //     const { startDate, endDate } = this.calculateSubscriptionDates(plan);
      
  //     // ✅ Prepare subscription data
  //     const subscriptionData = {
  //       seller_id: payment.seller_id,
  //       plan_id: plan.id,
  //       plan_name: plan.plan_name,
  //       payment_id: payment.id,
  //       billing_cycle: plan.billing_cycle,
  //       status: 'active',
        
  //       // Dates
  //       start_date: startDate.toISOString(),
  //       end_date: endDate.toISOString(),
        
  //       // Limits
  //       scan_limit: plan.limits?.max_scans ?? -1,
  //       current_scan_count: 0,
        
  //       // Metadata
  //       amount_paid: payment.amount,
  //       currency: payment.currency,
  //       razorpay_order_id: payment.razorpay_order_id,
  //       razorpay_payment_id: payment.razorpay_payment_id,
  //     };
      
  //     // ✅ Create subscription in Firestore
  //     const subscriptionId = await firebaseService.createSubscription(subscriptionData);
      
  //     logger.info(`✅ Subscription created successfully: ${subscriptionId}`);
      
  //     return {
  //       success: true,
  //       subscriptionId,
  //       subscription: {
  //         id: subscriptionId,
  //         ...subscriptionData,
  //       },
  //     };
      
  //   } catch (error) {
  //     logger.error('❌ Error creating subscription:', error);
  //     return {
  //       success: false,
  //       error: error.message,
  //     };
  //   }
  // } 
  async createSubscriptionFromPayment(payment, plan) {
  try {
    logger.info('📝 Creating subscription from payment...', {
      paymentId: payment.id,
      sellerId: payment.seller_id,
      planName: plan.plan_name,
    });
    
    // ✅ Check if seller already has active subscription
    const existingSub = await firebaseService.getActiveSubscription(payment.seller_id);
    
    if (existingSub) {
      logger.warn(`⚠️ Seller already has active subscription: ${existingSub.id}`);
      
      // ✅ NEW: Deactivate old subscription
      logger.info(`🔄 Replacing old subscription: ${existingSub.id} → ${plan.plan_name}`);
      
      await firebaseService.updateSubscriptionStatus(existingSub.id, {
        status: 'replaced',
        replaced_at: new Date().toISOString(),
        replaced_by_plan_id: plan.id,
        replaced_by_plan_name: plan.plan_name,
        end_date: new Date().toISOString(), // Expire immediately
      });
      
      logger.info(`✅ Old subscription deactivated: ${existingSub.id}`);
    }
    
    // ✅ Calculate dates for NEW subscription
    const { startDate, endDate } = this.calculateSubscriptionDates(plan);
    
    // ✅ Prepare subscription data
    const subscriptionData = {
      seller_id: payment.seller_id,
      plan_id: plan.id,
      plan_name: plan.plan_name,
      payment_id: payment.id,
      billing_cycle: plan.billing_cycle,
      status: 'active',
      
      // Dates
      start_date: startDate.toISOString(),
      end_date: endDate.toISOString(),
      
      // Limits
      scan_limit: plan.limits?.max_scans ?? -1,
      current_scan_count: 0,
      
      // Metadata
      amount_paid: payment.amount,
      currency: payment.currency,
      razorpay_order_id: payment.razorpay_order_id,
      razorpay_payment_id: payment.razorpay_payment_id,
      
      // ✅ Track replacement
      replaces_subscription_id: existingSub?.id || null,
    };
    
    // ✅ Create NEW subscription in Firestore
    const subscriptionId = await firebaseService.createSubscription(subscriptionData);
    
    logger.info(`✅ New subscription created: ${subscriptionId} (Plan: ${plan.plan_name})`);
    
    return {
      success: true,
      subscriptionId,
      subscription: {
        id: subscriptionId,
        ...subscriptionData,
      },
    };
    
  } catch (error) {
    logger.error('❌ Error creating subscription:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ CHECK IF SUBSCRIPTION IS FUNCTIONALLY EXPIRED
  // ═══════════════════════════════════════════════════════════════
  
  async isSubscriptionExpired(subscription) {
    try {
      let expiredReason = null;
      
      // Check status first
      const expiredStatuses = ['completed', 'cancelled', 'replaced', 'expired'];
      if (expiredStatuses.includes(subscription.status)) {
        logger.info(`✅ Subscription expired by status: ${subscription.status}`);
        return true;
      }
      
      // Check time-based expiry
      if (subscription.end_date) {
        const now = new Date();
        const endDate = new Date(subscription.end_date);
        if (now > endDate) {
          logger.info(`✅ Subscription expired by time`);
          expiredReason = 'time_expired';
        }
      }
      
      // Check scan limit expiry
      if (!expiredReason && subscription.plan_id) {
        const plan = await firebaseService.getPlanById(subscription.plan_id);
        if (plan && plan.limits && plan.limits.max_scans > 0) {
          const currentCount = subscription.current_scan_count || 0;
          const maxScans = plan.limits.max_scans;
          
          if (currentCount >= maxScans) {
            logger.info(`✅ Subscription expired by scan limit: ${currentCount}/${maxScans}`);
            expiredReason = 'scan_limit_exceeded';
            
            // ✅ AUTO-UPDATE: Mark as expired in Firestore for consistency
            try {
              await firebaseService.updateSubscriptionStatus(subscription.id, {
                status: 'expired',
                expired_at: new Date().toISOString(),
                expiry_reason: expiredReason,
              });
              logger.info(`✅ Subscription marked as expired in Firestore: ${subscription.id}`);
            } catch (updateError) {
              logger.warn(`⚠️ Could not update subscription status: ${updateError.message}`);
            }
            
            return true;
          }
        }
      }
      
      if (expiredReason && expiredReason === 'time_expired') {
        // ✅ AUTO-UPDATE: Mark time-expired subscriptions
        try {
          await firebaseService.updateSubscriptionStatus(subscription.id, {
            status: 'expired',
            expired_at: new Date().toISOString(),
            expiry_reason: 'time_expired',
          });
          logger.info(`✅ Subscription marked as expired (time): ${subscription.id}`);
        } catch (updateError) {
          logger.warn(`⚠️ Could not update subscription status: ${updateError.message}`);
        }
        return true;
      }
      
      logger.info(`ℹ️ Subscription is still ACTIVE`);
      return false;
      
    } catch (error) {
      logger.error('❌ Error checking subscription expiry:', error);
      return false;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // ✅ VALIDATE SUBSCRIPTION BEFORE PAYMENT
  // ═══════════════════════════════════════════════════════════════
  
  async validateSubscriptionEligibility(sellerId, planId) {
    try {
      logger.info(`🔍 Validating subscription eligibility...`, {
        sellerId,
        planId,
      });
      
      // ✅ Check for active subscription
      const activeSub = await firebaseService.getActiveSubscription(sellerId);
      
      if (activeSub) {
        // Check if trying to buy same plan
        if (activeSub.plan_id === planId) {
          // ✅ NEW: Check if existing subscription is expired
          const isExpired = await this.isSubscriptionExpired(activeSub);
          
          if (isExpired) {
            logger.info(`✅ Existing subscription is expired, allowing renewal`);
            return {
              eligible: true,
              existingSubscription: activeSub,
              isRenewal: true,
            };
          }
          
          return {
            eligible: false,
            reason: 'You already have an active subscription for this plan',
            existingSubscription: activeSub,
          };
        }
        
        // ✅ IMPROVED: Check if existing subscription is expired before allowing plan change
        const isExpired = await this.isSubscriptionExpired(activeSub);
        
        if (isExpired) {
          logger.info(`✅ Existing subscription is expired, allowing plan upgrade/change`);
          return {
            eligible: true,
            existingSubscription: activeSub,
            isRenewal: false,
          };
        }
        
        // Allow upgrade/downgrade to different plan
        logger.info(`ℹ️ Seller has existing subscription, allowing plan change`);
      }
      
      return {
        eligible: true,
        existingSubscription: activeSub || null,
      };
      
    } catch (error) {
      logger.error('❌ Error validating eligibility:', error);
      throw error;
    }
  }
}

export default new SubscriptionService();