import {registerMfaRoutes,enforceMfa} from './routes/mfa';
import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import passport from "./auth";
import { requireAuth } from "./middleware/requireAuth";
import { checkSubscription } from "./middleware/checkSubscription";
import { db } from "./db";
import { exportLogs, users } from "@shared/schema";
import { eq, and, gte } from "drizzle-orm";
import { registerDocumentTrackingRoutes } from "./routes/documentTracking";
import { registerClientRoutes } from "./routes/clients";
import { registerAuthRoutes } from "./routes/auth";
import adminRoutes from "./routes/admin";
import { registerEmailRoutes } from "./routes/email";
import { registerSignatureRequestRoutes } from "./routes/signatureRequests";
import { registerPaymentRoutes } from "./routes/payments";
import { registerAdminPaymentRoutes } from "./routes/adminPayments";
import { registerMonnifyRoutes } from "./routes/monnify";
import { registerBusinessProfileRoutes } from "./routes/businessProfile";
import { registerBillingRoutes } from "./routes/billing";
import { registerDocumentRequestRoutes } from "./routes/documentRequests";
import { registerAccountLifecycleRoutes } from "./routes/accountLifecycle";
import { registerWorkspaceRoutes } from "./routes/workspace";
import { registerElectronicSignatureRoutes } from "./routes/electronicSignatures";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use(enforceMfa);
  registerMfaRoutes(app);
  // Authentication routes (email/password + Google OAuth)
  registerAuthRoutes(app);
  registerBusinessProfileRoutes(app);
  registerBillingRoutes(app);
  registerDocumentRequestRoutes(app);
  registerAccountLifecycleRoutes(app);
  registerWorkspaceRoutes(app);
  registerElectronicSignatureRoutes(app);

  // Subscription & Export Tracking routes
  
  // Get user's subscription status and per-template usage
  app.get("/api/subscription/status", requireAuth, checkSubscription, async (req, res) => {
    try {
      const userId = (req.user as any).id;

      // Get all exports grouped by template type
      const allExports = await db
        .select()
        .from(exportLogs)
        .where(eq(exportLogs.userId, userId));

      // Count usage per template type
      const templateUsage: Record<string, number> = {};
      allExports.forEach((log) => {
        const templateType = log.templateType;
        templateUsage[templateType] = (templateUsage[templateType] || 0) + 1;
      });

      res.json({
        tier: (req as any).subscription.tier,
        status: (req as any).subscription.status,
        templateUsage,
      });
    } catch (error) {
      console.error("Error fetching subscription status:", error);
      res.status(500).json({ error: "Failed to fetch subscription status" });
    }
  });

  // Log an export
  app.post("/api/exports/log", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { templateType } = req.body;

      if (!templateType) {
        return res.status(400).json({ error: "Template type is required" });
      }

      await db.insert(exportLogs).values({
        userId,
        templateType,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error logging export:", error);
      res.status(500).json({ error: "Failed to log export" });
    }
  });

  // Get today's export count
  app.get("/api/exports/today", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const exportsToday = await db
        .select()
        .from(exportLogs)
        .where(
          and(
            eq(exportLogs.userId, userId),
            gte(exportLogs.exportDate, today)
          )
        );

      res.json({ count: exportsToday.length });
    } catch (error) {
      console.error("Error fetching export count:", error);
      res.status(500).json({ error: "Failed to fetch export count" });
    }
  });

  // Register document tracking and reminder routes
  registerDocumentTrackingRoutes(app);

  // Register client management routes
  registerClientRoutes(app);

  // Register admin routes
  app.use("/api/admin", adminRoutes);

  // Register email routes
  registerEmailRoutes(app);

  // Register signature request routes
  registerSignatureRequestRoutes(app);

  // Register payment routes (PayPal + Crypto)
  registerPaymentRoutes(app);
  
  // Register Monnify payment routes (Nigerian gateway)
  registerMonnifyRoutes(app);

  // Register admin payment routes
  registerAdminPaymentRoutes(app);

  return httpServer;
}

