import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { accounts, backgroundJobs, businessEvents } from "../shared/schema";
import { db } from "../server/db";
import { privateFileStorage } from "../server/documentRequests/fileStorage";
import { enqueueFileDeletion, runDueJobs } from "../server/jobs/outbox";

const [account] = await db.select({ id: accounts.id }).from(accounts).limit(1);
if (!account) throw new Error("An account is required for the deletion-job check");
const requestId = crypto.randomUUID();
const object = await privateFileStorage.put(Buffer.from(`pilot-delete-${Date.now()}`), { accountId: account.id, requestId });
const entityId = crypto.randomUUID();
try {
  await enqueueFileDeletion(db as any, { accountId: account.id, entityId, provider: object.provider, key: object.key });
  await runDueJobs(100);
  const [job] = await db.select().from(backgroundJobs).where(eq(backgroundJobs.idempotencyKey, `file:${object.provider}:${object.key}:delete`)).limit(1);
  console.log(JSON.stringify({ queued: Boolean(job), status: job?.status, physicalObjectDeleted: !(await privateFileStorage.exists(object.key)), failureVisible: job?.status === "failed" ? Boolean(job.lastError) : null }));
  if (job?.status !== "completed" || await privateFileStorage.exists(object.key)) process.exitCode = 1;
} finally {
  await db.delete(backgroundJobs).where(eq(backgroundJobs.idempotencyKey, `file:${object.provider}:${object.key}:delete`));
  await db.delete(businessEvents).where(eq(businessEvents.entityId, entityId));
  await privateFileStorage.delete(object.key);
}
setTimeout(() => process.exit(process.exitCode || 0), 50);
