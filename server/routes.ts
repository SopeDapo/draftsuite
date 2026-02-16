import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import passport from "./auth";
import { requireAuth } from "./middleware/requireAuth";
import { checkSubscription } from "./middleware/checkSubscription";
import { db } from "./db";
import { exportLogs, users } from "@shared/schema";
import { eq, and, gte } from "drizzle-orm";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Authentication routes
  
  // Initiate Google OAuth
  app.get("/api/auth/google", 
    passport.authenticate("google", { 
      scope: ["profile", "email"] 
    })
  );

  // Google OAuth callback
  app.get("/api/auth/google/callback",
    passport.authenticate("google", { 
      failureRedirect: "/login?error=auth_failed" 
    }),
    (req, res) => {
      // Successful authentication, redirect to dashboard
      res.redirect("/dashboard");
    }
  );

  // Logout
  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  // Get current user
  app.get("/api/auth/user", (req, res) => {
    if (req.isAuthenticated()) {
      res.json({ user: req.user });
    } else {
      res.status(401).json({ user: null });
    }
  });

  // Subscription & Export Tracking routes
  
  // Get user's subscription status and today's export count
  app.get("/api/subscription/status", requireAuth, checkSubscription, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Count exports today
      const exportsToday = await db
        .select()
        .from(exportLogs)
        .where(
          and(
            eq(exportLogs.userId, userId),
            gte(exportLogs.exportDate, today)
          )
        );

      res.json({
        tier: (req as any).subscription.tier,
        status: (req as any).subscription.status,
        exportsToday: exportsToday.length,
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

  return httpServer;
}
