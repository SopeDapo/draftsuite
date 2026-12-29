import { registerRevenueAdminRoutes } from "./revenue";
import type { Express } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { db } from "../db";
import { users, subscriptions, pendingPayments } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

// Middleware to check if user is admin
function requireAdmin(req: any, res: any, next: any) {
  const user = req.user as any;
  
  if (!user || user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  
  next();
}

export function registerAdminPaymentRoutes(app: Express) {
  registerRevenueAdminRoutes(app);
  app.use('/api/admin/manual-upgrade',requireAuth,requireAdmin,(_req,res)=>{res.status(410).json({error:'Use verified payment approval'});});
  
  // Get all pending USDT payments
  app.get("/api/admin/pending-payments", requireAuth, requireAdmin, async (req, res) => {
    try {
      const payments = await db
        .select({
          id: pendingPayments.id,
          userId: pendingPayments.userId,
          userEmail: users.email,
          userDisplayName: users.displayName,
          paymentReference: pendingPayments.paymentReference,
          transactionHash: pendingPayments.transactionHash,
          plan: pendingPayments.plan,
          amount: pendingPayments.amount,
          status: pendingPayments.status,
          createdAt: pendingPayments.createdAt,
          approvedAt: pendingPayments.approvedAt,
          rejectionReason: pendingPayments.rejectionReason,
        })
        .from(pendingPayments)
        .leftJoin(users, eq(pendingPayments.userId, users.id))
        .where(eq(pendingPayments.status, "pending"))
        .orderBy(desc(pendingPayments.createdAt));

      res.json(payments);
    } catch (error: any) {
      console.error("Error fetching pending payments:", error);
      res.status(500).json({ error: "Failed to fetch pending payments" });
    }
  });

  // Get all payments (pending, approved, rejected)
  app.get("/api/admin/all-payments", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { status } = req.query;

      let query = db
        .select({
          id: pendingPayments.id,
          userId: pendingPayments.userId,
          userEmail: users.email,
          userDisplayName: users.displayName,
          paymentReference: pendingPayments.paymentReference,
          transactionHash: pendingPayments.transactionHash,
          plan: pendingPayments.plan,
          amount: pendingPayments.amount,
          status: pendingPayments.status,
          createdAt: pendingPayments.createdAt,
          approvedAt: pendingPayments.approvedAt,
          rejectionReason: pendingPayments.rejectionReason,
        })
        .from(pendingPayments)
        .leftJoin(users, eq(pendingPayments.userId, users.id));

      if (status && typeof status === "string") {
        query = query.where(eq(pendingPayments.status, status)) as any;
      }

      const payments = await query.orderBy(desc(pendingPayments.createdAt));

      res.json(payments);
    } catch (error: any) {
      console.error("Error fetching payments:", error);
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  // Approve USDT payment and upgrade user
  app.post("/api/admin/approve-payment/:paymentId", requireAuth, requireAdmin, async (req, res) => {
    try {
      const paymentId = Array.isArray(req.params.paymentId) ? req.params.paymentId[0] : req.params.paymentId;
      const adminUser = req.user as any;

      // Get payment details
      const [payment] = await db
        .select()
        .from(pendingPayments)
        .where(eq(pendingPayments.id, paymentId))
        .limit(1);

      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }

      if (payment.status !== "pending") {
        return res.status(400).json({ error: "Payment has already been processed" });
      }

      // Get user details
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, payment.userId))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Create or update subscription
      const tier = payment.plan === "monthly" ? "pro_monthly" : "pro_yearly";
      const periodDays = payment.plan === "monthly" ? 30 : 365;

      const [existingSubscription] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, payment.userId))
        .limit(1);

      if (existingSubscription) {
        // Update existing subscription
        await db
          .update(subscriptions)
          .set({
            tier,
            status: "active",
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + periodDays * 24 * 60 * 60 * 1000),
            cancelAtPeriodEnd: false,
            updatedAt: new Date(),
          })
          .where(eq(subscriptions.id, existingSubscription.id));
      } else {
        // Create new subscription
        await db.insert(subscriptions).values({
          userId: payment.userId,
          tier,
          status: "active",
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + periodDays * 24 * 60 * 60 * 1000),
          cancelAtPeriodEnd: false,
        });
      }

      // Update user tier
      await db
        .update(users)
        .set({
          subscriptionTier: "pro",
          subscriptionStatus: "active",
          updatedAt: new Date(),
        })
        .where(eq(users.id, payment.userId));

      // Mark payment as approved
      await db
        .update(pendingPayments)
        .set({
          status: "approved",
          approvedBy: adminUser.id,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(pendingPayments.id, paymentId));

      res.json({
        success: true,
        message: `User ${user.email} has been upgraded to Pro (${payment.plan})`,
      });
    } catch (error: any) {
      console.error("Error approving payment:", error);
      res.status(500).json({ error: "Failed to approve payment" });
    }
  });

  // Reject USDT payment
  app.post("/api/admin/reject-payment/:paymentId", requireAuth, requireAdmin, async (req, res) => {
    try {
      const paymentId = Array.isArray(req.params.paymentId) ? req.params.paymentId[0] : req.params.paymentId;
      const { reason } = req.body;
      const adminUser = req.user as any;

      // Get payment details
      const [payment] = await db
        .select()
        .from(pendingPayments)
        .where(eq(pendingPayments.id, paymentId))
        .limit(1);

      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }

      if (payment.status !== "pending") {
        return res.status(400).json({ error: "Payment has already been processed" });
      }

      // Mark payment as rejected
      await db
        .update(pendingPayments)
        .set({
          status: "rejected",
          approvedBy: adminUser.id,
          approvedAt: new Date(),
          rejectionReason: reason || "Transaction could not be verified",
          updatedAt: new Date(),
        })
        .where(eq(pendingPayments.id, paymentId));

      res.json({
        success: true,
        message: "Payment has been rejected",
      });
    } catch (error: any) {
      console.error("Error rejecting payment:", error);
      res.status(500).json({ error: "Failed to reject payment" });
    }
  });

  // Get all subscriptions (for subscription management)
  app.get("/api/admin/subscriptions", requireAuth, requireAdmin, async (req, res) => {
    try {
      const allSubscriptions = await db
        .select({
          id: subscriptions.id,
          userId: subscriptions.userId,
          userEmail: users.email,
          userDisplayName: users.displayName,
          tier: subscriptions.tier,
          status: subscriptions.status,
          currentPeriodStart: subscriptions.currentPeriodStart,
          currentPeriodEnd: subscriptions.currentPeriodEnd,
          cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
          createdAt: subscriptions.createdAt,
        })
        .from(subscriptions)
        .leftJoin(users, eq(subscriptions.userId, users.id))
        .orderBy(desc(subscriptions.createdAt));

      res.json(allSubscriptions);
    } catch (error: any) {
      console.error("Error fetching subscriptions:", error);
      res.status(500).json({ error: "Failed to fetch subscriptions" });
    }
  });

  // Manually upgrade user to Pro (for special cases)
  app.post("/api/admin/manual-upgrade", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { userId, plan } = req.body as { userId: string; plan: string }; // plan: 'monthly' or 'yearly'
      const adminUser = req.user as any;

      if (!userId || !plan || !["monthly", "yearly"].includes(plan)) {
        return res.status(400).json({ error: "User ID and valid plan required" });
      }

      // Get user
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Create or update subscription
      const tier = plan === "monthly" ? "pro_monthly" : "pro_yearly";
      const periodDays = plan === "monthly" ? 30 : 365;

      const [existingSubscription] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .limit(1);

      if (existingSubscription) {
        await db
          .update(subscriptions)
          .set({
            tier,
            status: "active",
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + periodDays * 24 * 60 * 60 * 1000),
            cancelAtPeriodEnd: false,
            updatedAt: new Date(),
          })
          .where(eq(subscriptions.id, existingSubscription.id));
      } else {
        await db.insert(subscriptions).values({
          userId,
          tier,
          status: "active",
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + periodDays * 24 * 60 * 60 * 1000),
          cancelAtPeriodEnd: false,
        });
      }

      // Update user tier
      await db
        .update(users)
        .set({
          subscriptionTier: "pro",
          subscriptionStatus: "active",
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));

      res.json({
        success: true,
        message: `User ${user.email} has been manually upgraded to Pro (${plan})`,
      });
    } catch (error: any) {
      console.error("Error manual upgrade:", error);
      res.status(500).json({ error: "Failed to upgrade user" });
    }
  });

  // Cancel user subscription (admin override)
  app.post("/api/admin/cancel-subscription/:userId", requireAuth, requireAdmin, async (req, res) => {
    try {
      const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;

      const [subscription] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .limit(1);

      if (!subscription) {
        return res.status(404).json({ error: "No subscription found for this user" });
      }

      // Cancel subscription
      await db
        .update(subscriptions)
        .set({
          status: "cancelled",
          cancelAtPeriodEnd: true,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.id, subscription.id));

      // Downgrade user
      await db
        .update(users)
        .set({
          subscriptionTier: "free",
          subscriptionStatus: "cancelled",
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));

      res.json({
        success: true,
        message: "Subscription cancelled and user downgraded to free tier",
      });
    } catch (error: any) {
      console.error("Error cancelling subscription:", error);
      res.status(500).json({ error: "Failed to cancel subscription" });
    }
  });
}
