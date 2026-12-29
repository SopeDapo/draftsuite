import type { Express } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { checkSubscription, requireProTier } from "../middleware/checkSubscription";
import { db } from "../db";
import { signatureRequests, trackedDocuments, users } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";
import { sendSignatureRequestEmail, sendSignatureCompletedEmail } from "../services/emailService";
import { publicTokenRateLimit } from '../middleware/security';
import { isLegacySigningEnabled } from '../config/security';

export function registerSignatureRequestRoutes(app: Express) {
  const legacySigningEnabled = isLegacySigningEnabled();
  app.use('/api/signature-requests', publicTokenRateLimit, (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    if (legacySigningEnabled) return next();
    const status = req.method === 'POST' ? 503 : 410;
    return res.status(status).json({ error: 'The legacy signing workflow is unavailable while it is rebuilt.' });
  });
  // Create signature request (Pro only)
  app.post("/api/signature-requests", requireAuth, checkSubscription, requireProTier, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { documentId, recipientName, recipientEmail, documentData, message } = req.body;

      if (!documentId || !recipientName || !recipientEmail || !documentData) {
        return res.status(400).json({ 
          error: "Missing required fields: documentId, recipientName, recipientEmail, documentData" 
        });
      }

      // Verify document belongs to user
      const document = await db.query.trackedDocuments.findFirst({
        where: and(
          eq(trackedDocuments.id, documentId),
          eq(trackedDocuments.userId, userId)
        ),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Get user info for email
      const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

      // Generate unique signing token
      const signingToken = crypto.randomBytes(32).toString('hex');

      // Create signature request
      const [signatureRequest] = await db.insert(signatureRequests).values({
        userId,
        documentId,
        recipientName,
        recipientEmail,
        signingToken,
        documentData,
        status: "pending",
      }).returning();

      // Update document status to "sent_for_signature"
      await db.update(trackedDocuments)
        .set({ 
          status: "sent_for_signature",
          updatedAt: new Date(),
        })
        .where(eq(trackedDocuments.id, documentId));

      // Send signature request email
      const signingUrl = `${process.env.FRONTEND_URL || "http://localhost:8847"}/sign/${signingToken}`;
      try {
        await sendSignatureRequestEmail(
          recipientEmail,
          recipientName,
          document.title,
          signingUrl,
          user?.displayName || user?.email || "Someone",
          message,
          document.trackingToken || undefined
        );
        console.log(`Signature request email sent to: ${recipientEmail}`);
      } catch (emailError) {
        console.error("Failed to send signature request email:", emailError);
        // Don't fail the request if email fails
      }

      res.json({
        success: true,
        signingToken,
        signatureRequestId: signatureRequest.id,
      });
    } catch (error) {
      console.error("Error creating signature request:", error);
      res.status(500).json({ error: "Failed to create signature request" });
    }
  });

  // Get signature request by token (public, no auth)
  app.get("/api/signature-requests/:token", async (req, res) => {
    try {
      const { token } = req.params;

      const signatureRequest = await db.query.signatureRequests.findFirst({
        where: eq(signatureRequests.signingToken, token),
        with: {
          documentId: true,
        },
      });

      if (!signatureRequest) {
        return res.status(404).json({ error: "Signature request not found" });
      }

      if (signatureRequest.status === "signed") {
        return res.status(400).json({ error: "Document already signed" });
      }

      // Get document details
      const document = await db.query.trackedDocuments.findFirst({
        where: eq(trackedDocuments.id, signatureRequest.documentId),
      });

      res.json({
        recipientName: signatureRequest.recipientName,
        documentTitle: document?.title || "Document",
        documentData: signatureRequest.documentData,
        status: signatureRequest.status,
      });
    } catch (error) {
      console.error("Error fetching signature request:", error);
      res.status(500).json({ error: "Failed to fetch signature request" });
    }
  });

  // Submit signature (public, no auth)
  app.post("/api/signature-requests/:token/sign", async (req, res) => {
    try {
      const { token } = req.params;
      const { signatureData, signedDocumentData } = req.body;

      if (!signatureData || !signedDocumentData) {
        return res.status(400).json({ 
          error: "Missing required fields: signatureData, signedDocumentData" 
        });
      }

      const signatureRequest = await db.query.signatureRequests.findFirst({
        where: eq(signatureRequests.signingToken, token),
      });

      if (!signatureRequest) {
        return res.status(404).json({ error: "Signature request not found" });
      }

      if (signatureRequest.status === "signed") {
        return res.status(400).json({ error: "Document already signed" });
      }

      // Get document and owner info for email
      const document = await db.query.trackedDocuments.findFirst({
        where: eq(trackedDocuments.id, signatureRequest.documentId),
      });

      const [owner] = await db.select().from(users).where(eq(users.id, signatureRequest.userId)).limit(1);

      // Update signature request
      await db.update(signatureRequests)
        .set({
          status: "signed",
          signedAt: new Date(),
          signatureData,
          documentData: signedDocumentData, // Store signed PDF
        })
        .where(eq(signatureRequests.id, signatureRequest.id));

      // Update document status to "signed"
      await db.update(trackedDocuments)
        .set({
          status: "signed",
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(trackedDocuments.id, signatureRequest.documentId));

      // Send signature completion email to document owner
      if (owner && document) {
        try {
          await sendSignatureCompletedEmail(
            owner.email,
            owner.displayName || owner.email,
            signatureRequest.recipientName,
            document.title
          );
          console.log(`Signature completed email sent to: ${owner.email}`);
        } catch (emailError) {
          console.error("Failed to send signature completed email:", emailError);
          // Don't fail the request if email fails
        }
      }

      res.json({
        success: true,
        message: "Document signed successfully",
      });
    } catch (error) {
      console.error("Error submitting signature:", error);
      res.status(500).json({ error: "Failed to submit signature" });
    }
  });

  // Get signature requests for a document (authenticated)
  app.get("/api/documents/:documentId/signature-requests", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const documentId = (Array.isArray(req.params.documentId) 
        ? req.params.documentId[0] 
        : req.params.documentId) as string;

      // Verify document belongs to user
      const document = await db.query.trackedDocuments.findFirst({
        where: and(
          eq(trackedDocuments.id, documentId),
          eq(trackedDocuments.userId, userId)
        ),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      const requests = await db.query.signatureRequests.findMany({
        where: eq(signatureRequests.documentId, documentId),
        orderBy: (signatureRequests, { desc }) => [desc(signatureRequests.createdAt)],
      });

      res.json(requests);
    } catch (error) {
      console.error("Error fetching signature requests:", error);
      res.status(500).json({ error: "Failed to fetch signature requests" });
    }
  });
}
