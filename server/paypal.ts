// PayPal Plan IDs (create these in PayPal dashboard)
// NOTE: Update PayPal plans to new pricing: $10/month and $100/year
export const PAYPAL_PLANS = {
  PRO_MONTHLY: process.env.PAYPAL_PLAN_ID_MONTHLY || "",
  PRO_YEARLY: process.env.PAYPAL_PLAN_ID_YEARLY || "",
};

// Pricing structure
export const PRICING = {
  USD: {
    monthly: 10,
    yearly: 100,
  },
  NGN: {
    monthly: 8000,
    yearly: 80000,
  },
};
