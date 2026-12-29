import test from "node:test";
import assert from "node:assert/strict";
import { buildBusinessProfileValues, buildDuplicateDocument } from "./domain";

test("duplicate preserves editable content but creates a fresh tenant-owned draft", () => {
  const content = { invoiceNumber: "INV-1", items: [{ description: "Design", amount: 50 }] };
  const copy = buildDuplicateDocument({ clientId: null, templateType: "invoice", title: "Invoice INV-1", clientName: "Client", amount: "50", dueDate: null, metadata: "{}", content }, "owner-b", "fresh-token");
  assert.equal(copy.userId, "owner-b"); assert.equal(copy.title, "Invoice INV-1 (Copy)"); assert.equal(copy.status, "draft");
  assert.deepEqual(copy.content, content); assert.equal(copy.trackingToken, "fresh-token");
});

test("profile upsert ownership always comes from the authenticated tenant", () => {
  const values = buildBusinessProfileValues("authenticated-user", { businessName: "Acme", defaultCurrency: "USD" });
  assert.equal(values.userId, "authenticated-user"); assert.equal(values.businessName, "Acme");
});
