// ═══════════════════════════════════════════════════════════════
// ✅ VALIDATOR UTILITY
// ═══════════════════════════════════════════════════════════════

export const isValidEmail = (email) => {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
};

export const isValidAmount = (amount) => {
  return typeof amount === 'number' && amount > 0;
};

export const isValidCurrency = (currency) => {
  const validCurrencies = ['INR', 'USD', 'EUR'];
  return validCurrencies.includes(currency);
};

export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  return input.trim().replace(/<[^>]*>/g, ''); // Remove HTML tags
};