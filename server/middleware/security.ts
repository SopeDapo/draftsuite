import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { allowedBrowserOrigins } from '../config/security';

export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('Content-Security-Policy', 'default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\' https://fonts.googleapis.com; font-src \'self\' https://fonts.gstatic.com data:; img-src \'self\' data: blob: https:; frame-src \'self\' data: blob: https://www.paypal.com https://*.monnify.com; connect-src \'self\' https://api.country.is https://*.paypal.com https://*.monnify.com');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const privatePage = /^\/(?:api(?:\/|$)|request(?:\/|$)|signature-link(?:\/|$)|reset-password(?:\/|$)|sign(?:\/|$))/.test(req.path);
  res.setHeader('Referrer-Policy', privatePage ? 'no-referrer' : 'strict-origin-when-cross-origin');
  if (privatePage) res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production' && req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}

export function privateRouteNoIndex(req: Request, res: Response, next: NextFunction) {
  const privatePath = req.path.startsWith('/api/') || /^\/(login|forgot-password|reset-password|sign|signatures|signature-link|request|requests|payment|dashboard|documents|clients|follow-ups|drafts|generator|checkout|billing|settings|admin)(\/|$)/.test(req.path);
  if (privatePath) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'private, no-store');
  }
  next();
}

export function enforceBrowserOrigin(req: Request, res: Response, next: NextFunction) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) || !req.path.startsWith('/api/')) return next();
  const origin = req.get('origin'), referer = req.get('referer');
  const site = req.get('sec-fetch-site');
  if (site === 'cross-site') return res.status(403).json({ error: 'Request origin is not allowed' });
  const source = origin || referer;
  if (source) {
    try {
      const parsed = new URL(source);
      if (!parsed.username && !parsed.password && (!origin || origin === parsed.origin) && allowedBrowserOrigins().has(parsed.origin)) return next();
    } catch {}
  } else if (!req.get('cookie') && !site && /^(application\/json|application\/octet-stream)(?:;|$)/i.test(req.get('content-type') || '')) {
    // Non-browser, non-cookie clients. Browser cookie requests must supply provenance.
    return next();
  }
  return res.status(403).json({ error: 'Request origin is not allowed' });
}

interface Bucket { count: number; resetAt: number }
export function createRateLimit(windowMs: number, limit: number, options: {maxKeys?: number; now?: () => number} = {}): RequestHandler {
  const buckets = new Map<string, Bucket>();
  const maxKeys = options.maxKeys ?? 10_000, clock = options.now ?? Date.now;
  let nextSweep = 0;
  return (req, res, next) => {
    const now = clock();
    if (now >= nextSweep) {
      buckets.forEach((value,key)=>{if(value.resetAt<=now)buckets.delete(key);});
      nextSweep = now + Math.min(windowMs, 60_000);
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const current = buckets.get(key);
    if (!current && buckets.size >= maxKeys) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({error:'Too many requests. Please try again later.'});
    }
    const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
    bucket.count += 1; buckets.set(key, bucket);
    if (bucket.count <= limit) return next();
    res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  };
}

export const authRateLimit = createRateLimit(15 * 60_000, 10);
export const publicTokenRateLimit = createRateLimit(15 * 60_000, 30);
// IP-scoped, never token-scoped: rotating invalid bearer tokens cannot create unbounded buckets.
export const guestRequestRateLimit = createRateLimit(60_000, 30);
export const emailRateLimit = createRateLimit(60 * 60_000, 30);
export const paymentRateLimit = createRateLimit(15 * 60_000, 20);
