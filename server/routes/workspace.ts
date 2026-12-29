import type { Express } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { backgroundJobs, businessEvents, businessProfiles, clients, documentRequests, trackedDocuments } from "@shared/schema";
import { db, pool } from "../db";
import { hasPro } from "../services/subscriptionPolicy";
import { STORAGE_ALLOCATIONS } from "../services/storageAllocation";
import { requireAuth } from "../middleware/requireAuth";
import { accountContext } from "../accounts/context";
import { workspaceMetrics } from "../workspace/summary";
export function registerWorkspaceRoutes(app: Express) {
  app.get("/api/workspace/summary", requireAuth, async (req, res) => {
    const { accountId } = await accountContext(req);
    const [clientRows, requests, documents, profiles, events] = await Promise.all([
      db.select().from(clients).where(eq(clients.accountId, accountId)), db.select().from(documentRequests).where(eq(documentRequests.accountId, accountId)), db.select().from(trackedDocuments).where(eq(trackedDocuments.accountId, accountId)), db.select().from(businessProfiles).where(eq(businessProfiles.accountId, accountId)).limit(1), db.select().from(businessEvents).where(eq(businessEvents.accountId, accountId)).orderBy(desc(businessEvents.occurredAt)).limit(8),
    ]);
    const requestIds = requests.map((request) => request.id);
    const jobs = requestIds.length ? await db.select().from(backgroundJobs).where(and(eq(backgroundJobs.accountId, accountId), inArray(backgroundJobs.entityId, requestIds))).orderBy(desc(backgroundJobs.updatedAt)) : [];
    const latestDelivery = new Map<string, typeof jobs[number]>(); jobs.filter((job) => job.jobType === "request.delivery" || job.jobType === "request.reminder_email").forEach((job) => { if (!latestDelivery.has(job.entityId)) latestDelivery.set(job.entityId, job); });
    const metrics = workspaceMetrics(requests, documents); const clientNames = new Map(clientRows.map((client) => [client.id, client.name])); const failures = requests.filter((request) => latestDelivery.get(request.id)?.status === "failed");
    const attention = [...failures.map((request) => ({ type: "delivery_failed", id: request.id, title: `Delivery failed: ${request.title}`, detail: clientNames.get(request.clientId) || "Client", href: `/requests?request=${request.id}` })), ...metrics.overdueRequests.filter((request) => !failures.some((failed) => failed.id === request.id)).map((request) => ({ type: "request_overdue", id: request.id, title: `Request overdue: ${request.title}`, detail: clientNames.get(request.clientId) || "Client", href: `/requests?request=${request.id}` })), ...metrics.overdueInvoices.map((document) => ({ type: "invoice_overdue", id: document.id, title: `Invoice overdue: ${document.title}`, detail: document.clientId ? clientNames.get(document.clientId) || "Client" : "Billing", href: `/billing/invoices/${document.id}` }))].slice(0, 6);
    const [usageResult, subscriptionResult, reminderResult] = await Promise.all([
      pool.query('SELECT coalesce(sum(bytes),0)::text AS bytes, count(*) FILTER (WHERE bytes IS NULL)::int AS unknown FROM account_storage_objects WHERE account_id=$1', [accountId]),
      pool.query('SELECT s.* FROM subscriptions s JOIN accounts a ON a.owner_user_id=s.user_id WHERE a.id=$1', [accountId]),
      pool.query('SELECT count(*)::int AS count FROM reminders WHERE account_id=$1 AND is_completed=false', [accountId]),
    ]);
    const subscription = subscriptionResult.rows[0], pro = hasPro(subscription && {...subscription,currentPeriodEnd:subscription.current_period_end});
    const billingCount = documents.filter(d => ['quotation','invoice','receipt'].includes(d.templateType)).length;
    res.json({ businessName: profiles[0]?.businessName || '', defaultCurrency: profiles[0]?.defaultCurrency || 'USD', requestCount: requests.length, billingCount,
      usage: { storageBytes: usageResult.rows[0].bytes, storageUnknown: usageResult.rows[0].unknown > 0, storageLimit: pro ? STORAGE_ALLOCATIONS.pro : STORAGE_ALLOCATIONS.free, billingCount, billingLimit: pro ? null : 10, reminders: reminderResult.rows[0].count, reminderLimit: pro ? null : 5 },
      plan: { tier: pro ? 'pro' : 'free', status: subscription ? (pro ? subscription.status : 'expired') : 'none', paidThrough: subscription?.current_period_end || null },
      clientCount: clientRows.length, businessConfigured: Boolean(profiles[0]?.businessName?.trim()), metrics: { outstandingRequests: metrics.outstandingRequests.length, overdueRequests: metrics.overdueRequests.length, unpaidInvoices: metrics.unpaidInvoices.length, overdueInvoices: metrics.overdueInvoices.length, outstandingByCurrency: metrics.outstandingByCurrency }, attention, recentActivity: events.map((event) => ({ id: event.id, eventName: event.eventName, entityType: event.entityType, entityId: event.entityId, occurredAt: event.occurredAt })) });
  });
}
