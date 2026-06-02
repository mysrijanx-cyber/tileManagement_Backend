// ═══════════════════════════════════════════════════════════════
// 📝 LOGGER UTILITY - CONSOLE LOGGING
// ═══════════════════════════════════════════════════════════════

import config from '../config/env.config.js';

class Logger {
  info(message, meta = {}) {
    console.log(`[INFO] ${message}`, meta);
  }
  
  error(message, meta = {}) {
    console.error(`[ERROR] ${message}`, meta);
  }
  
  warn(message, meta = {}) {
    console.warn(`[WARN] ${message}`, meta);
  }
  
  debug(message, meta = {}) {
    if (config.nodeEnv === 'development') {
      console.debug(`[DEBUG] ${message}`, meta);
    }
  }
}

export default new Logger();