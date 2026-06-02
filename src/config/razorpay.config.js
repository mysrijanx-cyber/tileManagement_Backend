// ═══════════════════════════════════════════════════════════════
// 💳 RAZORPAY SDK CONFIGURATION
// ═══════════════════════════════════════════════════════════════

import Razorpay from 'razorpay';
import config from './env.config.js';

let razorpayInstance;

try {
  razorpayInstance = new Razorpay({
    key_id: config.razorpay.keyId,
    key_secret: config.razorpay.keySecret,
  });
  
  console.log('✅ Razorpay SDK initialized successfully');
  console.log(`   Key ID: ${config.razorpay.keyId.substring(0, 15)}...`);
} catch (error) {
  console.error('❌ Razorpay SDK initialization failed:', error.message);
  throw error;
}

export default razorpayInstance;