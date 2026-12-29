import test from 'node:test';
import assert from 'node:assert/strict';
import { getCookieDomain, getRequestTokenEncryptionKey, getSessionSecret, isLegacySigningEnabled } from '../config/security';
import { PdfValidationError, validatePdfDataUrl } from './pdfValidation';
import { createRateLimit, privateRouteNoIndex } from '../middleware/security';
import { paymentMatches, shouldActivatePayment } from './paymentValidation';
import { reminderBelongsToUser } from './reminderOwnership';
import { readFileSync } from 'node:fs';

test('production rejects a missing session secret', () => {
  assert.throws(() => getSessionSecret({ NODE_ENV: 'production' }), /SESSION_SECRET is required/);
});

test('legacy signing cannot be enabled in production', () => {
  assert.equal(isLegacySigningEnabled({ NODE_ENV: 'production', ENABLE_LEGACY_SIGNATURES: 'true' }), false);
  assert.equal(isLegacySigningEnabled({ NODE_ENV: 'development', ENABLE_LEGACY_SIGNATURES: 'true' }), true);
});

test('a reminder owned by another tenant is rejected', () => {
  assert.equal(reminderBelongsToUser({ userId: 'user-a' }, 'user-a'), true);
  assert.equal(reminderBelongsToUser({ userId: 'user-a' }, 'user-b'), false);
});

test('PDF validation accepts a bounded PDF and rejects malformed or oversized data', () => {
  const valid = `data:application/pdf;base64,${Buffer.from('%PDF-1.4 test').toString('base64')}`;
  assert.equal(validatePdfDataUrl(valid, 100).byteLength, 13);
  assert.throws(() => validatePdfDataUrl('data:application/pdf;base64,bm90IGEgcGRm', 100), PdfValidationError);
  assert.throws(() => validatePdfDataUrl(valid, 5), (error: PdfValidationError) => error.status === 413);
});

test('focused rate limiting allows normal traffic then returns 429', () => {
  const middleware = createRateLimit(60_000, 2);
  const req = { ip: '127.0.0.1', socket: {} } as any;
  let status = 200;
  const res = { setHeader() {}, status(code: number) { status = code; return this; }, json() { return this; } } as any;
  let allowed = 0;
  middleware(req, res, () => { allowed += 1; });
  middleware(req, res, () => { allowed += 1; });
  middleware(req, res, () => { allowed += 1; });
  assert.equal(allowed, 2);
  assert.equal(status, 429);
});

test('private and token routes emit noindex headers', () => {
  const headers = new Map<string, string>();
  for(const route of ['/sign/private-token','/request/private-token','/signature-link/private-token','/billing/invoices/fixture','/settings/account']){
    headers.clear(); privateRouteNoIndex({path:route} as any,{setHeader:(key:string,value:string)=>headers.set(key,value)} as any,()=>{});
    assert.equal(headers.get('X-Robots-Tag'),'noindex, nofollow, noarchive');
  }
  headers.clear();privateRouteNoIndex({path:'/pdf-tools/merge'} as any,{setHeader:(key:string,value:string)=>headers.set(key,value)} as any,()=>{});assert.equal(headers.has('X-Robots-Tag'),false);
});

test('payment binding rejects mismatches and successful replay does not reactivate', () => {
  const intent = { userId: 'u1', plan: 'monthly', amount: 8000, paymentReference: 'p1', transactionReference: 't1', status: 'pending' };
  const valid = { userId: 'u1', plan: 'monthly', amount: 8000, currency: 'NGN', paymentReference: 'p1', transactionReference: 't1', status: 'PAID' };
  assert.equal(paymentMatches(intent, valid, 'NGN'), true);
  assert.equal(paymentMatches(intent, { ...valid, amount: 100 }, 'NGN'), false);
  assert.equal(paymentMatches(intent, { ...valid, userId: 'u2' }, 'NGN'), false);
  assert.equal(shouldActivatePayment('pending'), true);
  assert.equal(shouldActivatePayment('approved'), false);
});

test('authentication diagnostics do not serialize raw cookie values', () => {
  const authSource = readFileSync(new URL('../routes/auth.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(authSource, /cookieHeader\s*:/);
  assert.doesNotMatch(authSource, /cookies\s*:\s*req\.headers\.cookie\s*[,}]/);
});

test("production rejects weak request-token keys and malformed cookie domains", () => {
  assert.throws(() => getRequestTokenEncryptionKey({ NODE_ENV: "production" }), /REQUEST_TOKEN_ENCRYPTION_KEY/);
  assert.throws(() => getRequestTokenEncryptionKey({ NODE_ENV: "production", REQUEST_TOKEN_ENCRYPTION_KEY: "too-short" }), /at least 32/);
  assert.equal(getRequestTokenEncryptionKey({ NODE_ENV: "production", REQUEST_TOKEN_ENCRYPTION_KEY: "x".repeat(32) }).length, 32);
  assert.throws(() => getCookieDomain({ NODE_ENV: "production", COOKIE_DOMAIN: "https://clientdocs.app" }), /bare domain/);
  assert.equal(getCookieDomain({ NODE_ENV: "production", COOKIE_DOMAIN: "clientdocs.app" }), "clientdocs.app");
});