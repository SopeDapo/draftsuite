import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";

import { accounts, backgroundJobs, businessEvents } from "../shared/schema";
import { db } from "../server/db";
import { registerFileStorage, type FileStorage } from "../server/documentRequests/fileStorage";
import { enqueueFileDeletion, runDueJobs } from "../server/jobs/outbox";

const [account] = await db.select({ id: accounts.id }).from(accounts).limit(1);
if (!account) throw new Error("An account is required for the retry check");
const accountId = account.id;
const entityId = crypto.randomUUID();
const key = crypto.randomUUID();
const provider = `pilot-transient-${crypto.randomUUID()}`;
let failuresRemaining = 1;
const transientStorage: FileStorage = {
  provider,
  put: async data => ({ provider, key, size: data.length }),
  get: async () => Buffer.alloc(0),
  delete: async () => { if (failuresRemaining-- > 0) throw new Error("simulated transient provider failure"); },
  exists: async () => false,
  keys: async () => [],
};
registerFileStorage(transientStorage);

const idempotencyKey = `file:${provider}:${key}:delete`;
try {
  await enqueueFileDeletion(db as any, { accountId, entityId, provider, key });
  await runDueJobs(100);
  const [afterFailure] = await db.select().from(backgroundJobs).where(eq(backgroundJobs.idempotencyKey, idempotencyKey)).limit(1);
  await db.update(backgroundJobs).set({ runAt: new Date() }).where(eq(backgroundJobs.id, afterFailure.id));
  await runDueJobs(100);
  const [afterRetry] = await db.select().from(backgroundJobs).where(eq(backgroundJobs.idempotencyKey, idempotencyKey)).limit(1);
  const result = {
    failureReturnedToPending: afterFailure.status === "pending" && afterFailure.attempts === 1 && Boolean(afterFailure.lastError),
    retryCompleted: afterRetry.status === "completed" && afterRetry.attempts === 2 && !afterRetry.lastError,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!Object.values(result).every(Boolean)) process.exitCode = 1;
} finally {
  await db.delete(backgroundJobs).where(eq(backgroundJobs.idempotencyKey, idempotencyKey));
  await db.delete(businessEvents).where(eq(businessEvents.entityId, entityId));
}
setTimeout(() => process.exit(process.exitCode || 0), 50);
