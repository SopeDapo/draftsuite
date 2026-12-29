import type { Express } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { accountForUser } from "../accounts/context";
import { db } from "../db";
import { trackedDocuments, reminders, clients } from "@shared/schema";
import { eq, and, gte, or, lte, desc, asc, isNull, sql } from "drizzle-orm";
import crypto from "crypto";
import { createDocumentSchema, updateDocumentSchema, isDocumentId, isCreatableDocumentType } from "../documents/validation";
import { buildDuplicateDocument } from "../documents/domain";
import { allocateBillingNumber, authoritativeBillingContent, billingTitle, canonicalizeBillingContent } from "../documents/billingService";
import { moneyToMinorUnits } from "@shared/billing";

// Helper to ensure route params are strings
const getParam = (param: string | string[] | undefined): string => {
  if (Array.isArray(param)) return param[0];
  return param || "";
};

export function registerDocumentTrackingRoutes(app: Express) {
  // Static route must be registered before /api/documents/:id.
  app.get("/api/documents/dashboard/summary", requireAuth, async (req, res) => {
    const account = await accountForUser((req.user as any).id); const now = new Date();
    const allDocuments = await db.select().from(trackedDocuments).where(eq(trackedDocuments.accountId, account.id));
    const allReminders = await db.select().from(reminders).where(and(eq(reminders.accountId, account.id), eq(reminders.isCompleted, false)));
    const completed = allDocuments.filter(d => ["completed", "paid", "finalized", "cancelled"].includes(d.status));
    res.json({ totalDocuments: allDocuments.length, activeCount: allDocuments.filter(d => ["draft", "sent", "unpaid"].includes(d.status)).length, completedCount: completed.length, overdueCount: allDocuments.filter(d => d.dueDate && new Date(d.dueDate) < now && !["completed", "paid", "finalized", "cancelled"].includes(d.status)).length, pendingRemindersCount: allReminders.filter(r => new Date(r.reminderDate) <= now).length, recentDocuments: allDocuments.slice(0, 5) });
  });
  // Check if document already exists (prevent duplicates)
  app.get("/api/documents/check-exists", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { documentNumber, templateType } = req.query;

      if (!documentNumber || !templateType) {
        return res.json({ exists: false });
      }

      // Check if a document with this number already exists for this user
      const existingDocs = await db
        .select()
        .from(trackedDocuments)
        .where(and(
          eq(trackedDocuments.userId, userId),
          eq(trackedDocuments.templateType, String(templateType)),
          sql`${trackedDocuments.metadata}::jsonb->>'documentNumber' = ${String(documentNumber)}`
        ))
        .limit(1);

      res.json({ exists: existingDocs.length > 0 });
    } catch (error) {
      console.error("Error checking document existence:", error);
      res.json({ exists: false });
    }
  });

  // Get payment status for an invoice number
  app.get("/api/documents/payment-status", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { invoiceNumber } = req.query;

      if (!invoiceNumber) {
        return res.json({ isPaid: false, paymentData: null });
      }

      // Find invoice by invoice number
      const [invoice] = await db
        .select()
        .from(trackedDocuments)
        .where(and(
          eq(trackedDocuments.userId, userId),
          eq(trackedDocuments.templateType, 'invoice'),
          sql`${trackedDocuments.metadata}::jsonb->>'documentNumber' = ${String(invoiceNumber)}`
        ))
        .limit(1);

      if (!invoice || invoice.status !== 'paid') {
        return res.json({ isPaid: false, paymentData: null });
      }

      res.json({
        isPaid: true,
        paymentData: {
          paidAt: invoice.paidAt,
          paymentMethod: invoice.paymentMethod,
          paymentReference: invoice.paymentReference,
          paymentNotes: invoice.paymentNotes,
        }
      });
    } catch (error) {
      console.error("Error checking payment status:", error);
      res.json({ isPaid: false, paymentData: null });
    }
  });

  // Create a tracked document
  app.post("/api/documents", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const parsed = createDocumentSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid document", details: parsed.error.flatten() });
      const { templateType, title, clientName, amount, status, dueDate, metadata, content } = parsed.data;
      const billingType = templateType;
      const documentNumber = await allocateBillingNumber(userId, billingType);
      const billingResult = authoritativeBillingContent(billingType, content, documentNumber);
      const canonicalContent = billingResult.content;

      let clientId = null;

      // Auto-create or link client for invoices and quotations
      if (clientName && clientName.trim() && ['invoice', 'quotation'].includes(templateType)) {
        const trimmedName = clientName.trim();
        
        // Try to find existing client by name (case-insensitive)
        const [existingClient] = await db
          .select()
          .from(clients)
          .where(and(
            eq(clients.userId, userId),
            sql`LOWER(${clients.name}) = LOWER(${trimmedName})`
          ))
          .limit(1);

        if (existingClient) {
          clientId = existingClient.id;
        } else {
          // Create new client
          const [newClient] = await db
            .insert(clients)
            .values({
              userId,
              accountId: account.id,
              name: trimmedName,
            })
            .returning();
          
          clientId = newClient.id;
        }
      }

      const [document] = await db
        .insert(trackedDocuments)
        .values({
          userId,
          accountId: account.id,
          clientId,
          templateType,
          title: billingTitle(billingType, documentNumber),
          clientName: clientName || null,
          amount: billingResult.displayAmount,
          amountMinor: billingResult.amountMinor,
          currency: billingResult.currency,
          status: status || "draft",
          dueDate: dueDate ? new Date(dueDate) : null,
          metadata: metadata ? JSON.stringify(metadata) : null,
          content: canonicalContent,
          documentNumber,
          trackingToken: crypto.randomBytes(16).toString("hex"),
          viewCount: 0,
        })
        .returning();
      res.json(document);
    } catch (error) {
      console.error("Error creating tracked document:", error);
      res.status(500).json({ error: "Failed to create tracked document" });
    }
  });

  // Get all tracked documents for user
  app.get("/api/documents", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { status, templateType } = req.query;

      let query = db
        .select()
        .from(trackedDocuments)
        .where(eq(trackedDocuments.userId, userId))
        .orderBy(desc(trackedDocuments.updatedAt));

      const documents = await query;

      // Filter by status if provided
      let filtered = documents;
      if (status) {
        filtered = documents.filter(doc => doc.status === status);
      }
      if (templateType) {
        filtered = filtered.filter(doc => doc.templateType === templateType);
      }

      res.json(filtered);
    } catch (error) {
      console.error("Error fetching tracked documents:", error);
      res.status(500).json({ error: "Failed to fetch tracked documents" });
    }
  });

  // Get documents by status categories
  app.get("/api/documents/by-status", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const now = new Date();

      const allDocuments = await db
        .select()
        .from(trackedDocuments)
        .where(eq(trackedDocuments.userId, userId))
        .orderBy(desc(trackedDocuments.updatedAt));

      // Categorize documents
      const active = allDocuments.filter(doc => 
        doc.status === "draft" || doc.status === "sent" || doc.status === "unpaid"
      );

      const completed = allDocuments.filter(doc => 
        doc.status === "completed" || doc.status === "paid" || doc.status === "signed" || doc.status === "finalized" || doc.status === "cancelled"
      );

      // Check for overdue documents
      const overdue = allDocuments.filter(doc => 
        doc.dueDate && 
        new Date(doc.dueDate) < now && 
        doc.status !== "completed" &&
        doc.status !== "paid" &&
        doc.status !== "signed"
      );

      res.json({
        active,
        completed,
        overdue,
        total: allDocuments.length,
      });
    } catch (error) {
      console.error("Error fetching documents by status:", error);
      res.status(500).json({ error: "Failed to fetch documents by status" });
    }
  });

  // Get a single tracked document
  app.get("/api/documents/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const id = getParam(req.params.id);
      if (!isDocumentId(id)) return res.status(400).json({ error: "Invalid document ID" });

      const [document] = await db
        .select()
        .from(trackedDocuments)
        .where(
          and(
            eq(trackedDocuments.id, id),
            eq(trackedDocuments.userId, userId)
          )
        );

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      res.json(document);
    } catch (error) {
      console.error("Error fetching tracked document:", error);
      res.status(500).json({ error: "Failed to fetch tracked document" });
    }
  });

  // Update a tracked document
  app.patch("/api/documents/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const id = getParam(req.params.id);
      if (!isDocumentId(id)) return res.status(400).json({ error: "Invalid document ID" });
      const parsed = updateDocumentSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid document update", details: parsed.error.flatten() });
      const updates = parsed.data;

      // Check if document exists and belongs to user
      const [existing] = await db
        .select()
        .from(trackedDocuments)
        .where(
          and(
            eq(trackedDocuments.id, id),
            eq(trackedDocuments.userId, userId)
          )
        );

      if (!existing) {
        return res.status(404).json({ error: "Document not found" });
      }
      if (["proposal", "nda", "service-agreement"].includes(existing.templateType)) return res.status(409).json({ error: "Historical legacy documents are read-only" });
      if (existing.templateType === "receipt" && existing.finalizedAt) return res.status(409).json({ error: "Finalized receipts cannot be edited" });
      if (existing.templateType === "invoice" && existing.status === "paid") return res.status(409).json({ error: "Paid invoices are immutable" });
      if (updates.templateType !== undefined && updates.templateType !== existing.templateType) return res.status(400).json({ error: "Document type cannot be changed" });
      if (existing.templateType === "invoice" && updates.status === "paid") return res.status(400).json({ error: "Use the payment workflow to mark an invoice paid" });
      if (updates.status !== undefined) {
        const allowed = existing.templateType === "invoice" ? ["draft", "sent", "unpaid", "paid", "overdue", "cancelled"]
          : existing.templateType === "quotation" ? ["draft", "sent", "cancelled"] : null;
        if (allowed && !allowed.includes(updates.status)) return res.status(400).json({ error: "Invalid status for this billing document" });
      }

      // Prepare update object
      const updateData: any = {
        updatedAt: new Date(),
      };

      if (updates.title !== undefined) updateData.title = updates.title;
      if (updates.clientName !== undefined) updateData.clientName = updates.clientName;
      if (updates.amount !== undefined) updateData.amount = updates.amount;
      if (updates.status !== undefined) {
        updateData.status = updates.status;
        // If status is completed, set completedAt
        if (updates.status === "completed") {
          updateData.completedAt = new Date();
        }
      }
      if (updates.dueDate !== undefined) {
        updateData.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
      }
      if (updates.metadata !== undefined) {
        updateData.metadata = updates.metadata ? JSON.stringify(updates.metadata) : null;
      }
      if (updates.content !== undefined) {
        if (["quotation", "invoice"].includes(existing.templateType) && existing.documentNumber) {
          const result = authoritativeBillingContent(existing.templateType as "quotation" | "invoice", updates.content, existing.documentNumber);
          updateData.content = result.content;
          updateData.amountMinor = result.amountMinor;
          updateData.currency = result.currency;
          updateData.amount = result.displayAmount;
        } else updateData.content = updates.content;
      }

      const [updated] = await db
        .update(trackedDocuments)
        .set(updateData)
        .where(and(eq(trackedDocuments.id, id), eq(trackedDocuments.userId, userId)))
        .returning();

      res.json(updated);
    } catch (error) {
      console.error("Error updating tracked document:", error);
      res.status(500).json({ error: "Failed to update tracked document" });
    }
  });

  // Delete a tracked document
  app.delete("/api/documents/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const id = getParam(req.params.id);
      if (!isDocumentId(id)) return res.status(400).json({ error: "Invalid document ID" });

      // Check if document exists and belongs to user
      const [existing] = await db
        .select()
        .from(trackedDocuments)
        .where(
          and(
            eq(trackedDocuments.id, id),
            eq(trackedDocuments.userId, userId)
          )
        );

      if (!existing) {
        return res.status(404).json({ error: "Document not found" });
      }
      const [dependent] = await db.select({ id: trackedDocuments.id }).from(trackedDocuments)
        .where(and(eq(trackedDocuments.userId, userId), eq(trackedDocuments.sourceDocumentId, id))).limit(1);
      if (dependent) return res.status(409).json({ error: "Delete the related billing document first" });

      await db
        .delete(trackedDocuments)
        .where(and(eq(trackedDocuments.id, id), eq(trackedDocuments.userId, userId)));

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting tracked document:", error);
      res.status(500).json({ error: "Failed to delete tracked document" });
    }
  });

  app.post("/api/documents/:id/duplicate", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const id = getParam(req.params.id);
      if (!isDocumentId(id)) return res.status(400).json({ error: "Invalid document ID" });
      const [source] = await db.select().from(trackedDocuments)
        .where(and(eq(trackedDocuments.id, id), eq(trackedDocuments.userId, userId))).limit(1);
      if (!source) return res.status(404).json({ error: "Document not found" });
      if (!isCreatableDocumentType(source.templateType)) return res.status(409).json({ error: "Legacy and finalized documents cannot be duplicated" });
      if (source.finalizedAt) return res.status(409).json({ error: "Finalized documents cannot be duplicated" });
      const values = buildDuplicateDocument(source, userId, crypto.randomBytes(16).toString("hex"));
      const billingType = (["quotation", "invoice"] as const).find((type) => type === source.templateType);
      if (billingType) {
        const number = await allocateBillingNumber(userId, billingType);
        Object.assign(values, { title: billingTitle(billingType, number), documentNumber: number, content: canonicalizeBillingContent(billingType, (source.content || {}) as Record<string, any>, number) });
      }
      Object.assign(values, { accountId: source.accountId });
      const [copy] = await db.insert(trackedDocuments).values({ ...values, accountId: source.accountId }).returning();
      res.status(201).json(copy);
    } catch (error) {
      console.error("Error duplicating tracked document:", error);
      res.status(500).json({ error: "Failed to duplicate document" });
    }
  });

  // Create a reminder for a document
  app.post("/api/reminders", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { documentId, reminderDate, message } = req.body;

      if (!documentId || !reminderDate) {
        return res.status(400).json({ error: "Document ID and reminder date are required" });
      }

      // Verify document belongs to user
      const [document] = await db
        .select()
        .from(trackedDocuments)
        .where(
          and(
            eq(trackedDocuments.id, documentId),
            eq(trackedDocuments.userId, userId)
          )
        );

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      const [reminder] = await db
        .insert(reminders)
        .values({
          userId,
          accountId: document.accountId,
          documentId,
          reminderDate: new Date(reminderDate),
          message: message || null,
        })
        .returning();

      res.json(reminder);
    } catch (error) {
      console.error("Error creating reminder:", error);
      res.status(500).json({ error: "Failed to create reminder" });
    }
  });

  // Get all reminders for user
  app.get("/api/reminders", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { pending } = req.query;

      let query = db
        .select()
        .from(reminders)
        .where(eq(reminders.userId, userId))
        .orderBy(asc(reminders.reminderDate));

      const allReminders = await query;

      // Filter pending reminders if requested
      if (pending === "true") {
        const now = new Date();
        const pendingReminders = allReminders.filter(
          r => !r.isCompleted && new Date(r.reminderDate) <= now
        );
        return res.json(pendingReminders);
      }

      res.json(allReminders);
    } catch (error) {
      console.error("Error fetching reminders:", error);
      res.status(500).json({ error: "Failed to fetch reminders" });
    }
  });

  // Get reminders for a specific document
  app.get("/api/reminders/document/:documentId", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const documentId = getParam(req.params.documentId);

      const documentReminders = await db
        .select()
        .from(reminders)
        .where(
          and(
            eq(reminders.documentId, documentId),
            eq(reminders.userId, userId)
          )
        )
        .orderBy(asc(reminders.reminderDate));

      res.json(documentReminders);
    } catch (error) {
      console.error("Error fetching document reminders:", error);
      res.status(500).json({ error: "Failed to fetch document reminders" });
    }
  });

  // Mark reminder as completed
  app.patch("/api/reminders/:id/complete", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const id = getParam(req.params.id);

      // Check if reminder exists and belongs to user
      const [existing] = await db
        .select()
        .from(reminders)
        .where(
          and(
            eq(reminders.id, id),
            eq(reminders.userId, userId)
          )
        );

      if (!existing) {
        return res.status(404).json({ error: "Reminder not found" });
      }

      const [updated] = await db
        .update(reminders)
        .set({
          isCompleted: true,
          completedAt: new Date(),
        })
        .where(eq(reminders.id, id))
        .returning();

      res.json(updated);
    } catch (error) {
      console.error("Error completing reminder:", error);
      res.status(500).json({ error: "Failed to complete reminder" });
    }
  });

  // Delete a reminder
  app.delete("/api/reminders/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const id = getParam(req.params.id);

      // Check if reminder exists and belongs to user
      const [existing] = await db
        .select()
        .from(reminders)
        .where(
          and(
            eq(reminders.id, id),
            eq(reminders.userId, userId)
          )
        );

      if (!existing) {
        return res.status(404).json({ error: "Reminder not found" });
      }

      await db
        .delete(reminders)
        .where(eq(reminders.id, id));

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting reminder:", error);
      res.status(500).json({ error: "Failed to delete reminder" });
    }
  });

  // Public tracking pixel: record when a recipient opens/Views a document
  app.get("/api/track/:token", async (req, res) => {
    try {
      const token = getParam(req.params.token);
      if (!token) {
        return res.status(404).end();
      }

      const [document] = await db
        .select()
        .from(trackedDocuments)
        .where(eq(trackedDocuments.trackingToken, token))
        .limit(1);

      if (!document) {
        return res.status(404).end();
      }

      const now = new Date();
      const updateData: any = {
        viewCount: (document.viewCount || 0) + 1,
        lastViewedAt: now,
        updatedAt: now,
      };

      if (!document.firstViewedAt) {
        updateData.firstViewedAt = now;
      }

      await db
        .update(trackedDocuments)
        .set(updateData)
        .where(eq(trackedDocuments.id, document.id));

      // Return 1x1 transparent GIF
      res.setHeader("Content-Type", "image/gif");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.send(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"));
    } catch (error) {
      console.error("Error recording document view:", error);
      res.status(500).end();
    }
  });

}





