import type { RequestHandler } from 'express';

export function canPurchaseSubscription(user: any, env: NodeJS.ProcessEnv = process.env) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const pilots = (env.SUBSCRIPTION_PAYMENT_PILOT_USER_IDS || '').split(',').map(v => v.trim()).filter(Boolean);
  return pilots.includes(user.id) || env.SUBSCRIPTION_PUBLIC_CHECKOUT_ENABLED === 'true';
}

export const requirePaymentPilot: RequestHandler = (req, res, next) => {
  if (!canPurchaseSubscription(req.user)) {
    res.status(403).json({ error: 'Paid checkout is in controlled acceptance. Contact support for pilot access.' });
    return;
  }
  next();
};
