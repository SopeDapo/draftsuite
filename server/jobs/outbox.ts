import {retryQuarantinedUploads} from '../security/uploadQuarantine';
import { deliverOnce } from "./notificationDelivery";
import { withAccountFileLock } from "../security/accountFileLock";
import { runPrivateObjectCleanup } from "../accounts/deletion";
import { scheduleSubscriptionNotices, deliverSubscriptionNotice } from "../services/subscriptionNotifications";
import { sendSubscriptionNoticeEmail } from "../services/emailService";
import { reconcileAbandonedStorage } from "../services/storageAllocation";
import { storageFor } from "../documentRequests/fileStorage";
import { hasPro } from "../services/subscriptionPolicy";
import { and, eq, lte, or, sql } from "drizzle-orm";
import { backgroundJobs, businessProfiles, clients, documentRequestItems, documentRequests, users, subscriptions } from "@shared/schema";
import { db } from "../db";
import { decryptGuestToken } from "../documentRequests/domain";
import { deletePrivateFile } from "../documentRequests/fileStorage";
import { sendDocumentRequestEmail } from "../services/emailService";
import { recordBusinessEvent } from "../events/businessEvents";
import { retryDelayMs, type RequestJobType } from "./domain";
import { executeSignatureJob, expireSignatures } from "../signatures/service";
import { sendElectronicSignatureEmail } from "../services/emailService";

export type JobWriter = Pick<typeof db, "insert">;

export async function enqueueRequestJob(tx: JobWriter, value: { accountId: string; type: RequestJobType; requestId: string; idempotencyKey: string; runAt?: Date; deliveryVersion?: number }) {
  await tx.insert(backgroundJobs).values({ accountId: value.accountId, jobType: value.type, entityType: "document_request", entityId: value.requestId, idempotencyKey: value.idempotencyKey, runAt: value.runAt || new Date(), payload: value.deliveryVersion === undefined ? {} : { deliveryVersion: value.deliveryVersion } }).onConflictDoNothing();
}

async function deliverRequestEmail(job: typeof backgroundJobs.$inferSelect) {
 return withAccountFileLock(job.accountId, async()=>{
  const [row] = await db.select({ request: documentRequests, client: clients, profile: businessProfiles, user: users }).from(documentRequests)
    .innerJoin(clients, eq(documentRequests.clientId, clients.id)).innerJoin(users, eq(documentRequests.userId, users.id))
    .leftJoin(businessProfiles, eq(documentRequests.accountId, businessProfiles.accountId))
    .where(and(eq(documentRequests.id, job.entityId), eq(documentRequests.accountId, job.accountId))).limit(1);
  if (!row || !row.request.tokenEncrypted || !row.client.email || row.request.status === "cancelled" || row.request.status === "complete" || !row.request.tokenExpiresAt || row.request.tokenExpiresAt <= new Date()) return;
  const jobVersion = Number((job.payload as any)?.deliveryVersion);
  if (Number.isFinite(jobVersion) && jobVersion !== row.request.deliveryVersion) return; // Superseded delivery: never emit an obsolete command.
  const token = decryptGuestToken(row.request.tokenEncrypted);
  const link = `${process.env.FRONTEND_URL || "http://localhost:8847"}/request/${token}`;
  const items = await db.select().from(documentRequestItems).where(eq(documentRequestItems.requestId, row.request.id));
  const reminder = job.jobType === "request.reminder_email";
  if (reminder) {const [subscription]=await db.select().from(subscriptions).where(eq(subscriptions.userId,row.user.id)).limit(1);if(!hasPro(subscription))return;}
  const outstanding = items.filter(item => item.required && item.status === "missing");
  if(reminder && !outstanding.length)return;
  await deliverOnce(job.idempotencyKey, ()=>sendDocumentRequestEmail(row.client.email!, row.profile?.businessName || row.user.displayName || row.user.email, row.request.title, (reminder ? outstanding : items.filter(item=>item.required)).map(item=>item.label), link, reminder));
  const now = new Date();
  if (reminder) await db.update(documentRequests).set({ reminderCount: sql`${documentRequests.reminderCount} + 1`, lastReminderAt: now, nextReminderAt: new Date(now.getTime() + 3 * 86400_000), updatedAt: now }).where(and(eq(documentRequests.id, row.request.id), eq(documentRequests.accountId, job.accountId)));
  await recordBusinessEvent(db as any, { accountId: job.accountId, actorType: "system", entityType: "document_request", entityId: row.request.id, eventName: reminder ? "request.reminder_sent" : "request.email_sent", metadata: { jobType: job.jobType } });
 });
}

export async function enqueueFileDeletion(tx: JobWriter, value: { accountId: string; entityId: string; provider: string; key: string }) {
  await tx.insert(backgroundJobs).values({ accountId: value.accountId, jobType: "file.delete", entityType: "stored_file", entityId: value.entityId, idempotencyKey: `file:${value.provider}:${value.key}:delete`, runAt: new Date(), payload: { provider: value.provider, key: value.key } }).onConflictDoNothing();
}

async function executeJob(job: typeof backgroundJobs.$inferSelect) {
  if(job.jobType === "subscription.notice") return deliverSubscriptionNotice(job,sendSubscriptionNoticeEmail);
  if (job.jobType.startsWith("signature.")) return executeSignatureJob(job, sendElectronicSignatureEmail);
  if (job.jobType === "file.delete") {
    const provider = String((job.payload as any)?.provider || ""), key = String((job.payload as any)?.key || "");
    if (!provider || !key) throw new Error("File deletion job is missing its storage reference");
    await deletePrivateFile(key, provider);
    await recordBusinessEvent(db as any, { accountId: job.accountId, actorType: "system", entityType: "stored_file", entityId: job.entityId, eventName: "file.deleted", metadata: { provider } });
    return;
  }
  await deliverRequestEmail(job);
}
export async function runDueJobs(limit = 10) {
  await runPrivateObjectCleanup();
  await retryQuarantinedUploads();
  await expireSignatures();
  await scheduleSubscriptionNotices();
  try {await reconcileAbandonedStorage(storageFor);} catch {console.error("Abandoned storage reconciliation failed; retained allocations for retry");}
  const now = new Date();
  const candidates = await db.select().from(backgroundJobs).where(or(and(eq(backgroundJobs.status, "pending"), lte(backgroundJobs.runAt, now)), and(eq(backgroundJobs.status, "processing"), lte(backgroundJobs.leaseExpiresAt, now)))).limit(limit);
  for (const candidate of candidates) {
    const lease = new Date(Date.now() + 5 * 60_000);
    const [claimed] = await db.update(backgroundJobs).set({ status: "processing", lockedAt: now, leaseExpiresAt: lease, attempts: sql`${backgroundJobs.attempts} + 1`, updatedAt: now })
      .where(and(eq(backgroundJobs.id, candidate.id), or(eq(backgroundJobs.status, "pending"), and(eq(backgroundJobs.status, "processing"), lte(backgroundJobs.leaseExpiresAt, now))))).returning();
    if (!claimed) continue;
    try {
      await executeJob(claimed);
      await db.update(backgroundJobs).set({ status: "completed", completedAt: new Date(), leaseExpiresAt: null, lastError: null, updatedAt: new Date() }).where(eq(backgroundJobs.id, claimed.id));
    } catch (error) {
      const attempts = claimed.attempts;
      await db.update(backgroundJobs).set({ status: attempts >= 5 ? "failed" : "pending", runAt: new Date(Date.now() + retryDelayMs(attempts)), leaseExpiresAt: null, lastError: claimed.jobType.startsWith("signature.") ? "Signing operation failed. Retry or contact support." : "Background operation failed; retry or operator review required", updatedAt: new Date() }).where(eq(backgroundJobs.id, claimed.id));
    }
  }
  return candidates.length;
}
