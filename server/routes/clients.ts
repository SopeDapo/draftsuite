import type { Express } from "express";
import { db } from "../db";
import { clients, trackedDocuments, documentRequests, documentRequestItems } from "@shared/schema";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { requireAuth } from "../middleware/requireAuth";
import { accountForUser } from "../accounts/context";
import { enqueueFileDeletion } from "../jobs/outbox";
import { recordBusinessEvent } from "../events/businessEvents";

export function registerClientRoutes(app: Express) {
  // Get all clients for the authenticated user
  app.get("/api/clients", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);

      const userClients = await db
        .select()
        .from(clients)
        .where(eq(clients.accountId, account.id))
        .orderBy(desc(clients.createdAt));

      res.json(userClients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  // Get a single client with statistics
  app.get("/api/clients/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const clientId = String(req.params.id);

      // Get client details
      const [client] = await db
        .select()
        .from(clients)
        .where(and(eq(clients.id, clientId), eq(clients.accountId, account.id)))
        .limit(1);

      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // Get client's documents
      const documents = await db
        .select()
        .from(trackedDocuments)
        .where(and(
          eq(trackedDocuments.clientId, clientId),
          eq(trackedDocuments.accountId, account.id)
        ))
        .orderBy(desc(trackedDocuments.createdAt));

      // Calculate statistics
      const stats = {
        totalInvoices: documents.filter((d: any) => d.templateType === 'invoice').length,
        totalPaid: documents.filter((d: any) => d.status === 'paid').length,
        totalOverdue: documents.filter((d: any) => d.status === 'overdue').length,
        totalRevenue: documents
          .filter((d: any) => d.status === 'paid' && (d.amountMinor != null || d.amount))
          .reduce((sum: number, d: any) => {
            if (d.amountMinor != null) return sum + d.amountMinor / 100;
            const numericAmount = parseFloat(String(d.amount || "").replace(/[^0-9.-]+/g, ""));
            return sum + (isNaN(numericAmount) ? 0 : numericAmount);
          }, 0),
        outstandingAmount: documents
          .filter((d: any) => ['sent', 'overdue'].includes(d.status) && (d.amountMinor != null || d.amount))
          .reduce((sum: number, d: any) => {
            if (d.amountMinor != null) return sum + d.amountMinor / 100;
            const numericAmount = parseFloat(String(d.amount || "").replace(/[^0-9.-]+/g, ""));
            return sum + (isNaN(numericAmount) ? 0 : numericAmount);
          }, 0),
      };

      res.json({
        client,
        documents,
        stats,
      });
    } catch (error) {
      console.error("Error fetching client details:", error);
      res.status(500).json({ error: "Failed to fetch client details" });
    }
  });

  // Create a new client
  app.post("/api/clients", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const { name, email, phone, address, company, notes } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({ error: "Client name is required" });
      }

      const [newClient] = await db
        .insert(clients)
        .values({
          userId,
          accountId: account.id,
          name: name.trim(),
          email: email?.trim() || null,
          phone: phone?.trim() || null,
          address: address?.trim() || null,
          company: company?.trim() || null,
          notes: notes?.trim() || null,
        })
        .returning();

      res.status(201).json(newClient);
    } catch (error) {
      console.error("Error creating client:", error);
      res.status(500).json({ error: "Failed to create client" });
    }
  });

  // Update a client
  app.patch("/api/clients/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const clientId = String(req.params.id);
      const { name, email, phone, address, company, notes } = req.body;

      // Verify client belongs to user
      const [existingClient] = await db
        .select()
        .from(clients)
        .where(and(eq(clients.id, clientId), eq(clients.accountId, account.id)))
        .limit(1);

      if (!existingClient) {
        return res.status(404).json({ error: "Client not found" });
      }

      const updateData: any = {
        updatedAt: new Date(),
      };

      if (name !== undefined) updateData.name = name.trim();
      if (email !== undefined) updateData.email = email?.trim() || null;
      if (phone !== undefined) updateData.phone = phone?.trim() || null;
      if (address !== undefined) updateData.address = address?.trim() || null;
      if (company !== undefined) updateData.company = company?.trim() || null;
      if (notes !== undefined) updateData.notes = notes?.trim() || null;

      const [updatedClient] = await db
        .update(clients)
        .set(updateData)
        .where(and(eq(clients.id, clientId), eq(clients.accountId, account.id)))
        .returning();

      res.json(updatedClient);
    } catch (error) {
      console.error("Error updating client:", error);
      res.status(500).json({ error: "Failed to update client" });
    }
  });

  // Delete a client
  app.delete("/api/clients/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const clientId = String(req.params.id);

      // Verify client belongs to user
      const [existingClient] = await db
        .select()
        .from(clients)
        .where(and(eq(clients.id, clientId), eq(clients.accountId, account.id)))
        .limit(1);

      if (!existingClient) {
        return res.status(404).json({ error: "Client not found" });
      }

      const clientRequests = await db.select({ id: documentRequests.id }).from(documentRequests).where(and(eq(documentRequests.clientId, clientId), eq(documentRequests.accountId, existingClient.accountId)));
      const requestItems = clientRequests.length ? await db.select().from(documentRequestItems).where(inArray(documentRequestItems.requestId, clientRequests.map((value) => value.id))) : [];
      await db.transaction(async tx => {
        for (const item of requestItems) if (item.storageKey) await enqueueFileDeletion(tx as any, { accountId: existingClient.accountId, entityId: item.id, provider: item.storageProvider || "local-private", key: item.storageKey });
        await recordBusinessEvent(tx as any, { accountId: existingClient.accountId, actorType: "user", actorId: userId, entityType: "client", entityId: clientId, eventName: "client.deleted", metadata: { queuedFileDeletions: requestItems.filter(item => item.storageKey).length } });
        await tx.delete(clients).where(and(eq(clients.id, clientId), eq(clients.accountId, existingClient.accountId)));
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting client:", error);
      res.status(500).json({ error: "Failed to delete client" });
    }
  });

  // Find or create client by name (for auto-creation from invoices)
  app.post("/api/clients/find-or-create", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const { name, email, phone, address, company } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({ error: "Client name is required" });
      }

      const trimmedName = name.trim();

      // Try to find existing client by name (case-insensitive)
      const [existingClient] = await db
        .select()
        .from(clients)
        .where(and(
          eq(clients.accountId, account.id),
          sql`LOWER(${clients.name}) = LOWER(${trimmedName})`
        ))
        .limit(1);

      if (existingClient) {
        return res.json(existingClient);
      }

      // Create new client if not found
      const [newClient] = await db
        .insert(clients)
        .values({
          userId,
          accountId: account.id,
          name: trimmedName,
          email: email?.trim() || null,
          phone: phone?.trim() || null,
          address: address?.trim() || null,
          company: company?.trim() || null,
        })
        .returning();

      res.status(201).json(newClient);
    } catch (error) {
      console.error("Error finding/creating client:", error);
      res.status(500).json({ error: "Failed to find or create client" });
    }
  });

  // Search clients by name
  app.get("/api/clients/search/:query", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const query = req.params.query;

      if (!query || query.length < 2) {
        return res.json([]);
      }

      const results = await db
        .select()
        .from(clients)
        .where(and(
          eq(clients.accountId, account.id),
          sql`LOWER(${clients.name}) LIKE LOWER(${'%' + query + '%'})`
        ))
        .orderBy(clients.name)
        .limit(10);

      res.json(results);
    } catch (error) {
      console.error("Error searching clients:", error);
      res.status(500).json({ error: "Failed to search clients" });
    }
  });
}





