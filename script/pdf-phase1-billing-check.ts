import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import { eq, inArray } from "drizzle-orm";
import { db, pool } from "../server/db";
import { users, trackedDocuments } from "../shared/schema";
import { accountForUser } from "../server/accounts/context";
import { registerDocumentTrackingRoutes } from "../server/routes/documentTracking";
import { registerBillingRoutes } from "../server/routes/billing";

// Disposable local route harness. Authentication is supplied by the fixture;
// this verifies route behavior and tenant ownership, not login/cookie transport.
const fixtureIds: string[] = [];
const app = express(); app.use(express.json());
let activeUser: any;
app.use((req, _res, next) => { req.user = activeUser; req.isAuthenticated = (() => Boolean(activeUser)) as any; next(); });
registerDocumentTrackingRoutes(app); registerBillingRoutes(app);
const server = app.listen(0, "127.0.0.1");
await new Promise<void>(resolve => server.once("listening", resolve));
const base = `http://127.0.0.1:${(server.address() as any).port}`;
async function api(path: string, body?: unknown, method = "POST", expected = 200) {
  const response = await fetch(base + path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const value = await response.json(); assert.equal(response.status, expected, `${method} ${path}: ${value.error || ""}`); return value;
}
try {
  const historical = await db.select({ type: trackedDocuments.templateType }).from(trackedDocuments).where(inArray(trackedDocuments.templateType, ["proposal", "nda", "service-agreement"]));
  const [owner] = await db.insert(users).values({ email: `phase1-${crypto.randomUUID()}@example.invalid`, displayName: "Disposable Phase 1" }).returning();
  fixtureIds.push(owner.id); activeUser = owner;
  const account = await accountForUser(owner.id);
  const content = { currency: "USD", items: [{ description: "Fixture service", quantity: 2, rate: 10.25, unitPrice: 10.25 }], taxRate: 0, discountRate: 0 };
  for (const type of ["proposal", "nda", "service-agreement", "agreement", "receipt"]) await api("/api/documents", { templateType: type, title: "Unsupported", content }, "POST", 400);
  const quote = await api("/api/documents", { templateType: "quotation", title: "Fixture quotation", content });
  const converted = await api(`/api/billing/quotations/${quote.id}/convert`, {}, "POST", 201);
  assert.equal(converted.sourceDocumentId, quote.id);
  const direct = await api("/api/documents", { templateType: "invoice", title: "Fixture invoice", content });
  for (const invoice of [converted, direct]) {
    assert.equal(invoice.amountMinor, 2050); assert.equal(invoice.accountId, account.id);
    await api(`/api/billing/invoices/${invoice.id}/pay`, { paymentMethod: "Bank Transfer", paymentReference: "DISPOSABLE" });
    await api(`/api/documents/${invoice.id}`, { content }, "PATCH", 409);
    const receipt = await api(`/api/billing/invoices/${invoice.id}/receipt`, {}, "POST", 201);
    assert.equal(receipt.sourceDocumentId, invoice.id); assert.equal(receipt.accountId, account.id); assert.equal(receipt.status, "finalized");
    await api(`/api/documents/${receipt.id}`, { title: "Changed" }, "PATCH", 409);
  }
  const [legacy] = await db.insert(trackedDocuments).values({ userId: owner.id, accountId: account.id, templateType: "proposal", title: "Disposable historical fixture", content: { title: "Preserved" } }).returning();
  assert.equal((await api(`/api/documents/${legacy.id}`, undefined, "GET")).content.title, "Preserved");
  await api(`/api/documents/${legacy.id}`, { title: "Changed" }, "PATCH", 409);
  await api(`/api/documents/${legacy.id}/duplicate`, {}, "POST", 409);
  const [outsider] = await db.insert(users).values({ email: `phase1-${crypto.randomUUID()}@example.invalid` }).returning(); fixtureIds.push(outsider.id); activeUser = outsider;
  await api(`/api/documents/${legacy.id}`, undefined, "GET", 404);
  console.log(JSON.stringify({ quotationInvoiceReceipt: true, directInvoiceReceipt: true, moneyAndOwnership: true, immutability: true, legacyCreationRejected: true, legacyReadPreserved: true, crossAccountRejected: true, existingLegacyCount: historical.length }));
} finally {
  for (const id of fixtureIds) await db.delete(users).where(eq(users.id, id));
  server.close(); await pool.end();
}
