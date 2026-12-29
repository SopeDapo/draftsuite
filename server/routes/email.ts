import {assertCleanEphemeral,QuarantineError} from '../security/uploadQuarantine';
import {deliverOnce} from '../jobs/notificationDelivery';
import type { Express } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { checkSubscription, requireProTier } from "../middleware/checkSubscription";
import { sendDocumentEmail, sendReminderEmail } from "../services/emailService";
import { db } from "../db";
import { trackedDocuments, reminders } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { REQUEST_LIMITS } from '../config/security';
import { PdfValidationError, validatePdfDataUrl } from '../security/pdfValidation';
import { emailRateLimit } from '../middleware/security';
import { findOwnedReminder, markOwnedReminderSent } from '../security/reminderOwnership';

export function registerEmailRoutes(app: Express) {
  app.post('/api/email/send-document', emailRateLimit, requireAuth, checkSubscription, requireProTier, async (req, res) => {
    try {
      const { recipientEmail, message, documentTitle, documentType, pdfBase64 } = req.body;
      const user = req.user as any;

      if (!recipientEmail || !documentTitle || !documentType || !pdfBase64) {
        return res.status(400).json({ 
          error: "Missing required fields: recipientEmail, documentTitle, documentType, pdfBase64" 
        });
      }
      const {bytes}=validatePdfDataUrl(pdfBase64, REQUEST_LIMITS.pdfBytes);
      await assertCleanEphemeral(bytes);

      // Resolve tracking token for view analytics
      let trackingToken = req.body.trackingToken || null;
      if (trackingToken) {
        const owned = await db.select({id:trackedDocuments.id}).from(trackedDocuments).where(and(eq(trackedDocuments.userId,user.id),eq(trackedDocuments.trackingToken,String(trackingToken)))).limit(1);
        if (!owned.length) return res.status(400).json({error:'Document tracking reference is not available for this account'});
      }
      if (!trackingToken && user?.id) {
        const [latestDoc] = await db
          .select()
          .from(trackedDocuments)
          .where(and(
            eq(trackedDocuments.userId, user.id),
            eq(trackedDocuments.title, documentTitle)
          ))
          .orderBy(desc(trackedDocuments.createdAt))
          .limit(1);
        trackingToken = latestDoc?.trackingToken || null;
      }

      // Send email with PDF attachment
      await sendDocumentEmail(
        recipientEmail,
        documentTitle,
        documentType,
        message || "",
        pdfBase64,
        user.displayName || user.email,
        trackingToken || undefined
      );

      res.json({ 
        success: true,
        message: "Email sent successfully",
        details: {
          recipient: recipientEmail,
          document: documentTitle,
          sentAt: new Date().toISOString(),
        }
      });
    } catch (error) {
      if(error instanceof QuarantineError)return res.status(error.status).json({error:error.message});
      if (error instanceof PdfValidationError) return res.status(error.status).json({ error: error.message });
      console.error("Error sending document email:", error);
      res.status(500).json({ error: "Failed to send email" });
    }
  });

  app.post('/api/email/send-reminder', emailRateLimit, requireAuth, checkSubscription, requireProTier, async (req, res) => {
    try {
      const { recipientEmail, message, documentTitle, reminderDate, reminderId } = req.body;
      const user = req.user as any;

      if (!recipientEmail || !documentTitle || !reminderDate) {
        return res.status(400).json({
          error: "Missing required fields: recipientEmail, documentTitle, reminderDate"
        });
      }

      if (reminderId) {
        const owned = await findOwnedReminder(db, String(reminderId), user.id);
        if (owned.length === 0) return res.status(404).json({ error: 'Reminder not found' });
      }

      // Send reminder email
      const deliver=()=>sendReminderEmail(
        recipientEmail,
        documentTitle,
        message || "",
        reminderDate,
        user.displayName || user.email
      );
      if(reminderId)await deliverOnce(`legacy:reminder:${reminderId}`,deliver);else await deliver();

      // If this send is tied to a reminder record, mark it as sent.
      if (reminderId) {
        const updated = await markOwnedReminderSent(db, String(reminderId), user.id, new Date());
        if (updated.length === 0) return res.status(404).json({ error: 'Reminder not found' });
      }

      res.json({
        success: true,
        message: "Reminder email sent successfully",
        details: {
          recipient: recipientEmail,
          document: documentTitle,
          sentAt: new Date().toISOString(),
        }
      });
    } catch (error) {
      console.error("Error sending reminder email:", error);
      res.status(500).json({ error: "Failed to send reminder email" });
    }
  });
}
