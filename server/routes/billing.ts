import type { Express } from "express";
import { and, eq } from "drizzle-orm";
import { trackedDocuments } from "@shared/schema";
import { calculateBillingTotals, moneyToMinorUnits } from "@shared/billing";
import { db } from "../db";
import { requireAuth } from "../middleware/requireAuth";
import { accountForUser } from "../accounts/context";
import { isDocumentId } from "../documents/validation";
import { recordBusinessEvent } from "../events/businessEvents";
import { allocateBillingNumber, billingTitle, canonicalizeBillingContent, findOwnedDocument, trackingToken } from "../documents/billingService";

export function registerBillingRoutes(app: Express) {
  app.post("/api/billing/quotations/:id/convert", requireAuth, async (req, res) => {
    const userId = (req.user as any).id; const id = String(req.params.id || "");
    if (!isDocumentId(id)) return res.status(400).json({ error: "Invalid quotation ID" });
    try {
      const account = await accountForUser(userId);
      const quote = await findOwnedDocument(id, account.id);
      if (!quote || quote.templateType !== "quotation") return res.status(404).json({ error: "Quotation not found" });
      const [existing] = await db.select().from(trackedDocuments).where(and(eq(trackedDocuments.accountId, account.id), eq(trackedDocuments.sourceDocumentId, id), eq(trackedDocuments.templateType, "invoice"))).limit(1);
      if (existing) return res.status(409).json({ error: "Quotation has already been converted", document: existing });
      const number = await allocateBillingNumber(userId, "invoice"); const quoteContent = (quote.content || {}) as Record<string, any>;
      const invoiceInput = { ...quoteContent, invoiceNumber: number, date: new Date().toISOString().slice(0, 10), dueDate: quoteContent.validUntil || "", billFrom: quoteContent.companyName || "", billFromAddress: quoteContent.companyAddress || "", billFromEmail: quoteContent.companyEmail || "", billTo: quoteContent.clientName || "", billToAddress: quoteContent.clientAddress || "", items: (quoteContent.items || []).map((item: any) => ({ ...item, rate: item.rate ?? item.unitPrice })), sourceQuotationNumber: quote.documentNumber };
      const content = canonicalizeBillingContent("invoice", invoiceInput, number);
      const [invoice] = await db.insert(trackedDocuments).values({ userId, accountId: quote.accountId, clientId: quote.clientId, templateType: "invoice", title: billingTitle("invoice", number), clientName: quote.clientName, amount: String((content as any).total), amountMinor: moneyToMinorUnits(String((content as any).total)), currency: String((content as any).currency || "USD"), status: "draft", content, documentNumber: number, sourceDocumentId: quote.id, trackingToken: trackingToken(), viewCount: 0 }).returning();
      await recordBusinessEvent(db as any, { accountId: quote.accountId, actorType: "user", actorId: userId, entityType: "document", entityId: invoice.id, eventName: "quotation.converted", metadata: { sourceDocumentId: quote.id } });
      res.status(201).json(invoice);
    } catch (error: any) {
      if (error?.code === "23505") return res.status(409).json({ error: "Quotation has already been converted" });
      console.error("Quotation conversion failed:", error); res.status(500).json({ error: "Failed to convert quotation" });
    }
  });

  app.post("/api/billing/invoices/:id/pay", requireAuth, async (req, res) => {
    const userId = (req.user as any).id; const id = String(req.params.id || "");
    if (!isDocumentId(id)) return res.status(400).json({ error: "Invalid invoice ID" });
    const { paymentMethod, paymentReference, paymentNotes, paidAt } = req.body || {};
    if (!String(paymentMethod || "").trim() || String(paymentReference || "").length > 200) return res.status(400).json({ error: "Payment method and a valid reference are required" });
    const account = await accountForUser(userId);
    const invoice = await findOwnedDocument(id, account.id);
    if (!invoice || invoice.templateType !== "invoice") return res.status(404).json({ error: "Invoice not found" });
    if (invoice.status === "paid") return res.json(invoice);
    if (["cancelled", "finalized"].includes(invoice.status)) return res.status(409).json({ error: "This invoice cannot be paid" });
    const paymentDate = paidAt ? new Date(paidAt) : new Date(); if (Number.isNaN(paymentDate.getTime())) return res.status(400).json({ error: "Invalid payment date" });
    const [updated] = await db.update(trackedDocuments).set({ status: "paid", paidAt: paymentDate, completedAt: paymentDate, paymentMethod: String(paymentMethod).slice(0, 100), paymentReference: String(paymentReference || "").slice(0, 200), paymentNotes: paymentNotes ? String(paymentNotes).slice(0, 1000) : null, updatedAt: new Date() }).where(and(eq(trackedDocuments.id, id), eq(trackedDocuments.accountId, account.id), eq(trackedDocuments.status, invoice.status))).returning();
    await recordBusinessEvent(db as any, { accountId: invoice.accountId, actorType: "user", actorId: userId, entityType: "document", entityId: invoice.id, eventName: "invoice.marked_paid", metadata: { paymentMethod: String(paymentMethod).slice(0, 100) } });
    res.json(updated);
  });

  app.post("/api/billing/invoices/:id/receipt", requireAuth, async (req, res) => {
    const userId = (req.user as any).id; const id = String(req.params.id || "");
    if (!isDocumentId(id)) return res.status(400).json({ error: "Invalid invoice ID" });
    try {
      const account = await accountForUser(userId);
    const invoice = await findOwnedDocument(id, account.id);
      if (!invoice || invoice.templateType !== "invoice") return res.status(404).json({ error: "Invoice not found" });
      if (invoice.status !== "paid") return res.status(409).json({ error: "Only paid invoices can generate receipts" });
      const [existing] = await db.select().from(trackedDocuments).where(and(eq(trackedDocuments.accountId, account.id), eq(trackedDocuments.sourceDocumentId, id), eq(trackedDocuments.templateType, "receipt"))).limit(1);
      if (existing) return res.status(409).json({ error: "A receipt already exists for this payment", document: existing });
      const number = await allocateBillingNumber(userId, "receipt"); const source = (invoice.content || {}) as Record<string, any>;
      const totals = calculateBillingTotals(source.items || [], source.discountRate, source.taxRate);
      const content = canonicalizeBillingContent("receipt", { businessName: source.billFrom, businessAddress: source.billFromAddress, businessEmail: source.billFromEmail, clientName: source.billTo, clientAddress: source.billToAddress, paymentDate: invoice.paidAt?.toISOString().slice(0, 10), amountPaid: totals.total, currency: source.currency || "USD", paymentMethod: invoice.paymentMethod, paymentReference: invoice.paymentReference, relatedInvoiceNumber: invoice.documentNumber || source.invoiceNumber, notes: invoice.paymentNotes || "Payment received in full", logo: source.logo }, number);
      const [receipt] = await db.insert(trackedDocuments).values({ userId, accountId: invoice.accountId, clientId: invoice.clientId, templateType: "receipt", title: billingTitle("receipt", number), clientName: invoice.clientName, amount: String(totals.total), amountMinor: moneyToMinorUnits(String(totals.total)), currency: String(source.currency || "USD"), status: "finalized", content, documentNumber: number, sourceDocumentId: invoice.id, finalizedAt: new Date(), trackingToken: trackingToken(), viewCount: 0 }).returning();
      await recordBusinessEvent(db as any, { accountId: invoice.accountId, actorType: "user", actorId: userId, entityType: "document", entityId: receipt.id, eventName: "receipt.generated", metadata: { sourceDocumentId: invoice.id } });
      res.status(201).json(receipt);
    } catch (error: any) {
      if (error?.code === "23505") return res.status(409).json({ error: "A receipt already exists for this payment" });
      console.error("Receipt generation failed:", error); res.status(500).json({ error: "Failed to generate receipt" });
    }
  });
}



