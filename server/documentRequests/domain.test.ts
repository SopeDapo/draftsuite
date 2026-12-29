import test from "node:test";
import assert from "node:assert/strict";
import { calculateRequestProgress, createGuestToken, createRequestSchema, decryptGuestToken, effectiveRequestStatus, encryptGuestToken, guestCanSubmit, hashGuestToken, isValidHttpUrl, itemBelongsToRequest, reminderEligibility } from "./domain";
import { validateRequestFile } from "./fileStorage";

test("creates a structured request with file, text and URL items", () => {
  const result = createRequestSchema.parse({ clientId: "fa7d7ef2-9af7-4d74-926d-4fcf4e986e99", title: "Client onboarding", items: [{ label: "Certificate", responseType: "file" }, { label: "Company name", responseType: "text" }, { label: "Website", responseType: "url", required: false }] });
  assert.equal(result.items.length, 3); assert.equal(result.items[0].required, true);
});

test("guest tokens are strong, hashed, expiring and recoverable only from encrypted storage", () => {
  const { token, hash } = createGuestToken(); assert.ok(token.length >= 40); assert.equal(hash, hashGuestToken(token)); assert.notEqual(hash, token);
  assert.equal(decryptGuestToken(encryptGuestToken(token)), token);
  const active = { status: "sent", tokenExpiresAt: new Date(Date.now() + 1000) }; const expired = { status: "sent", tokenExpiresAt: new Date(Date.now() - 1000) };
  assert.equal(guestCanSubmit(active), true); assert.equal(guestCanSubmit(expired), false); assert.equal(guestCanSubmit({ ...active, status: "cancelled" }), false);
});

test("progress completes only when every required item has a valid response", () => {
  const partial = calculateRequestProgress([{ required: true, status: "complete" }, { required: true, status: "missing" }, { required: false, status: "complete" }]);
  assert.deepEqual(partial, { completed: 2, total: 3, percent: 67, requiredComplete: false });
  assert.equal(calculateRequestProgress([{ required: true, status: "complete" }, { required: false, status: "missing" }]).requiredComplete, true);
});

test("overdue and reminder rules stop completed/cancelled requests and cap sends", () => {
  const now = new Date(); assert.equal(effectiveRequestStatus("sent", new Date(now.getTime() - 1), now), "overdue");
  assert.equal(reminderEligibility({ status: "sent", nextReminderAt: new Date(now.getTime() - 1), reminderCount: 0 }, now), true);
  assert.equal(reminderEligibility({ status: "complete", nextReminderAt: now, reminderCount: 0 }, now), false);
  assert.equal(reminderEligibility({ status: "in_progress", nextReminderAt: now, reminderCount: 3 }, now), false);
});

test("item ownership prevents cross-request and cross-tenant ID swapping", () => {
  assert.equal(itemBelongsToRequest({ requestId: "request-a" }, "request-a"), true);
  assert.equal(itemBelongsToRequest({ requestId: "request-b" }, "request-a"), false);
});

test("validates text URLs and bounded file content", () => {
  assert.equal(isValidHttpUrl("https://example.com/document"), true); assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
  assert.equal(validateRequestFile(Buffer.from("%PDF-example"), "certificate.pdf", "application/pdf").ok, true);
  assert.equal(validateRequestFile(Buffer.from("MZ executable"), "program.pdf", "application/pdf").ok, false);
  assert.equal(validateRequestFile(Buffer.alloc(8 * 1024 * 1024 + 1), "large.pdf", "application/pdf").ok, false);
});
