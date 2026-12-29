import {pool} from './db';
import {createHash} from 'node:crypto';
import test from "node:test";
import assert from "node:assert/strict";
import { authoritativeBillingContent } from "./documents/billingService";
import { requestDeliveryKey } from "./jobs/domain";
import { registerFileStorage, storageFor, type FileStorage } from "./documentRequests/fileStorage";
import { billingDocumentMutationError, contextualClientFields, contextualTemplate, needsBusinessProfile } from "../shared/acceptance";

test("billing authority recalculates totals and ignores supplied totals", () => {
  const result = authoritativeBillingContent("invoice", { currency: "usd", items: [{ description: "Service", quantity: "2", rate: "10.25", amount: 9999 }], discountRate: "10", taxRate: "20", subtotal: 9999, total: 9999 }, "INV-0001");
  assert.equal(result.amountMinor, 2214);
  assert.equal(result.content.subtotal, 20.5);
  assert.equal(result.content.discount, 2.05);
  assert.equal(result.content.tax, 3.69);
  assert.equal(result.content.total, 22.14);
  assert.equal(result.currency, "USD");
});

test("billing authority rejects malformed line items and currency", () => {
  assert.throws(() => authoritativeBillingContent("invoice", { currency: "US", items: [{ description: "x", quantity: 1, rate: 1 }] }, "INV-1"), /Currency/);
  assert.throws(() => authoritativeBillingContent("quotation", { items: [] }, "QT-1"), /line item/);
});

test("delivery keys are deterministic per command version", () => {
  assert.equal(requestDeliveryKey("request-1", "initial", 1), "request:request-1:initial:1");
  assert.notEqual(requestDeliveryKey("request-1", "resend", 2), requestDeliveryKey("request-1", "resend", 3));
});

test("persisted storage provider controls reads and deletes", async () => {
  let deleted = "";
  const provider: FileStorage = { provider: "test-object", async put(data) { return { provider: this.provider, key: "key", size: data.length }; }, async get(key) { return Buffer.from(`from:${key}`); }, async delete(key) { deleted = key; }, async exists() { return true; }, async keys() { return []; } };
  registerFileStorage(provider);
  const original=pool.query;
  (pool as any).query=async()=>({rows:[]});
  await assert.rejects(storageFor('test-object').get('abc'),/quarantined/);
  (pool as any).query=async()=>({rows:[{status:'clean',sha256:createHash('sha256').update('from:abc').digest('hex')}]});
  try{
  assert.equal((await storageFor("test-object").get("abc")).toString(), "from:abc");
  await storageFor("test-object").delete("abc");
  assert.equal(deleted, "abc");
  assert.throws(() => storageFor("unknown-provider"), /not configured/);
  }finally{pool.query=original;}
});

test("paid invoices and finalized receipts reject content mutation", () => {
  assert.equal(billingDocumentMutationError({ templateType: "invoice", status: "paid" }), "Paid invoices are immutable");
  assert.equal(billingDocumentMutationError({ templateType: "receipt", status: "finalized", finalizedAt: new Date() }), "Finalized receipts cannot be edited");
  assert.equal(billingDocumentMutationError({ templateType: "invoice", status: "draft" }), null);
});

test("dashboard and client creation context is deterministic", () => {
  assert.equal(contextualTemplate("quotation"), "quotation");
  assert.equal(contextualTemplate("invoice"), "invoice");
  assert.deepEqual(contextualClientFields("quotation", { name: "Acme", address: "Road" }), { clientName: "Acme", clientAddress: "Road" });
  assert.deepEqual(contextualClientFields("invoice", { name: "Acme" }), { billTo: "Acme", billToAddress: "" });
});

test("a missing business profile always triggers onboarding", () => {
  assert.equal(needsBusinessProfile(null), true);
  assert.equal(needsBusinessProfile({ businessName: "" }), true);
  assert.equal(needsBusinessProfile({ businessName: "Acme" }), false);
});