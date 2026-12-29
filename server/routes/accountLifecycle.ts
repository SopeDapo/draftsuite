import { deleteAccountWithCleanup } from "../accounts/deletion";
import { safeUser } from "@shared/safeUser";
import type { Express } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { backgroundJobs, businessEvents, businessProfiles, clients, documentRequestItems, documentRequests, reminders, trackedDocuments, users } from "@shared/schema";
import { db } from "../db";
import { requireAuth } from "../middleware/requireAuth";
import { accountContext } from "../accounts/context";
import { deletePrivateFile } from "../documentRequests/fileStorage";
import { z } from "zod";
import { signingFiles, signingExport } from "../signatures/lifecycle";

export function registerAccountLifecycleRoutes(app: Express, dependencies: {database?:typeof db;context?:typeof accountContext} = {}) {
 const database=dependencies.database ?? db, context=dependencies.context ?? accountContext;
  app.patch("/api/account/profile", requireAuth, async (req, res) => {
    const parsed = z.object({ displayName: z.string().trim().min(1).max(120) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Enter a valid display name" });
    const { userId } = await context(req);
    const [user] = await database.update(users).set({ displayName: parsed.data.displayName, updatedAt: new Date() }).where(eq(users.id, userId)).returning({ id: users.id, email: users.email, displayName: users.displayName, avatar: users.avatar });
    res.json({ user: safeUser(user) });
  });
  app.get("/api/account/export", requireAuth, async (req, res) => {
    const { userId, accountId, account } = await context(req);
    const [user] = await database.select({ id: users.id, email: users.email, displayName: users.displayName, createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
    const [profile] = await database.select().from(businessProfiles).where(eq(businessProfiles.accountId, accountId));
    const clientRows = await database.select().from(clients).where(eq(clients.accountId, accountId));
    const documents = await database.select().from(trackedDocuments).where(eq(trackedDocuments.accountId, accountId));
    const requests = await database.select().from(documentRequests).where(eq(documentRequests.accountId, accountId));
    const items = requests.length ? await database.select().from(documentRequestItems).where(inArray(documentRequestItems.requestId, requests.map((value) => value.id))) : [];
    const events = await database.select().from(businessEvents).where(eq(businessEvents.accountId, accountId));
    res.setHeader("Content-Disposition", `attachment; filename="clientdocs-export-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({ signatures: await signingExport(accountId), exportedAt: new Date(), user: safeUser(user), account, profile: profile || null, clients: clientRows, documents, requests: requests.map(({ tokenHash: _h, tokenEncrypted: _e, ...safe }) => safe), requestItems: items.map(({ storageKey: _k, ...safe }) => safe), events });
  });

  app.delete("/api/account", requireAuth, async (req, res) => {
    if (req.body?.confirmation !== "DELETE") return res.status(400).json({ error: "Type DELETE to confirm permanent account deletion" });
    const { userId, accountId } = await context(req);
    const queued = await deleteAccountWithCleanup(userId, accountId);
    req.logout(() => req.session.destroy(() => res.json({ success: true, deletedFiles: 0, orphanedFiles: 0, cleanupPending: queued })));
  });
  app.get("/api/account/operations/health", requireAuth, async (req, res) => {
    const { accountId } = await context(req);
    const jobs = await database.select({ status: backgroundJobs.status, jobType: backgroundJobs.jobType, lastError: backgroundJobs.lastError, updatedAt: backgroundJobs.updatedAt }).from(backgroundJobs).where(eq(backgroundJobs.accountId, accountId));
    const counts = jobs.reduce<Record<string, number>>((all, job) => ({ ...all, [job.status]: (all[job.status] || 0) + 1 }), {});
    res.json({ database: "reachable", worker: "in_process_every_minute", jobs: counts, failedJobs: jobs.filter(job => job.status === "failed").map(job => ({ jobType: job.jobType, error: job.lastError, updatedAt: job.updatedAt })), storage: { provider: "local-private", durableConfigured: Boolean(process.env.PRIVATE_UPLOAD_DIR && process.env.PRIVATE_UPLOAD_DURABLE === "true") }, smtpConfigured: Boolean(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) });
  });

  app.post("/api/account/operations/jobs/:id/retry", requireAuth, async (req, res) => {
    const { accountId } = await context(req);
    const [job] = await database.update(backgroundJobs).set({ status: "pending", runAt: new Date(), leaseExpiresAt: null, lockedAt: null, lastError: null, updatedAt: new Date() }).where(and(eq(backgroundJobs.id, String(req.params.id)), eq(backgroundJobs.accountId, accountId), eq(backgroundJobs.status, "failed"))).returning({ id: backgroundJobs.id });
    if (!job) return res.status(404).json({ error: "Failed job not found" });
    res.json({ queued: true });
  });
}
