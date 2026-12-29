import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ownsAccount } from "./accounts/context";
import { canClaimJob, requestDeliveryKey, requestReminderKey, retryDelayMs } from "./jobs/domain";
import { LocalPrivateFileStorage, reconcileOrphanFiles, replaceStoredFile } from "./documentRequests/fileStorage";
import { decryptGuestToken, encryptGuestToken } from "./documentRequests/domain";
import { moneyToMinorUnits, validBillingLineage } from "../shared/billing";
import { safeEventMetadata } from "./events/businessEvents";

test("account ownership cannot be selected by another user", () => {
  assert.equal(ownsAccount("user-a", "user-a"), true);
  assert.equal(ownsAccount("user-a", "user-b"), false);
});
test("jobs have stable idempotency keys, leases, and bounded retry", () => {
  assert.equal(requestDeliveryKey("r1", "initial", 1), requestDeliveryKey("r1", "initial", 1));
  assert.notEqual(requestDeliveryKey("r1", "initial", 1), requestDeliveryKey("r1", "resend", 1));
  assert.equal(requestReminderKey("r1", 2), "request:r1:reminder:2");
  assert.equal(canClaimJob("pending", new Date(0), null, new Date()), true);
  assert.equal(canClaimJob("processing", new Date(0), new Date(Date.now() + 60_000), new Date()), false);
  assert.ok(retryDelayMs(8) <= 3_600_000);
});
test("versioned request keys round trip and reject unknown versions", () => {
  const prior = process.env.REQUEST_TOKEN_ENCRYPTION_KEY; process.env.REQUEST_TOKEN_ENCRYPTION_KEY = "test-request-key";
  const encrypted = encryptGuestToken("guest-token-value"); assert.match(encrypted, /^v1\./); assert.equal(decryptGuestToken(encrypted), "guest-token-value");
  assert.throws(() => decryptGuestToken(encrypted.replace(/^v1/, "v9")), /Unknown request-token key version/);
  if (prior === undefined) delete process.env.REQUEST_TOKEN_ENCRYPTION_KEY; else process.env.REQUEST_TOKEN_ENCRYPTION_KEY = prior;
});
test("file replacement cleans failed uploads, preserves old file, then reconciles orphans", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "clientdocs-storage-")); const storage = new LocalPrivateFileStorage(root); const old = await storage.put(Buffer.from("old"));
  await assert.rejects(() => replaceStoredFile(storage, Buffer.from("new"), async () => { throw new Error("database failed"); }, old.key)); assert.equal((await storage.get(old.key)).toString(), "old");
  const saved = await replaceStoredFile(storage, Buffer.from("replacement"), async () => {}, old.key); assert.equal(await storage.exists(old.key), false); assert.equal((await storage.get(saved.key)).toString(), "replacement");
  const orphan = await storage.put(Buffer.from("orphan")); assert.deepEqual(await reconcileOrphanFiles(storage, new Set([saved.key]), true), [orphan.key]); await reconcileOrphanFiles(storage, new Set([saved.key]), false); assert.equal(await storage.exists(orphan.key), false); await rm(root, { recursive: true, force: true });
});
test("authoritative money conversion is decimal-exact and lineage is constrained", () => {
  assert.equal(moneyToMinorUnits("0.10"), 10); assert.equal(moneyToMinorUnits("19.999"), 2000); assert.equal(moneyToMinorUnits("123456.78"), 12345678);
  assert.equal(validBillingLineage("quotation", "invoice"), true); assert.equal(validBillingLineage("invoice", "receipt"), true); assert.equal(validBillingLineage("quotation", "receipt"), false);
});
test("business event metadata excludes secrets and payloads", () => {
  assert.deepEqual(safeEventMetadata({ status: "sent", count: 2, token: "secret", fileName: "private.pdf", content: "payload" }), { status: "sent", count: 2 });
});
