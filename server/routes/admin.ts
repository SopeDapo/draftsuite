import { safeUser } from "@shared/safeUser";
import { Router } from "express";
import { db } from "../db";
import { users, subscriptions, trackedDocuments, exportLogs } from "@shared/schema";
import { eq, desc, count, sql } from "drizzle-orm";
import { requireAdmin } from "../middleware/requireAdmin";

export function createAdminRoutes(database = db, authorize = requireAdmin) {
const router = Router();

// All admin routes require admin role
router.use(authorize);

// Get dashboard stats
router.get("/stats", async (req, res) => {
  try {
    const [userStats] = await database
      .select({
        total: count(),
        free: sql<number>`count(*) filter (where subscription_tier = 'free')`,
        pro: sql<number>`count(*) filter (where subscription_tier = 'pro')`,
      })
      .from(users);

    const [docStats] = await database
      .select({
        total: count(),
      })
      .from(trackedDocuments);

    const [exportStats] = await database
      .select({
        total: count(),
      })
      .from(exportLogs);

    const recentUsers = await database
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        subscriptionTier: users.subscriptionTier,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(10);

    res.json({
      users: {
        total: userStats.total,
        free: Number(userStats.free),
        pro: Number(userStats.pro),
        recent: recentUsers.map(safeUser),
      },
      documents: {
        total: docStats.total,
      },
      exports: {
        total: exportStats.total,
      },
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// Get all users with pagination
router.get("/users", async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = (page - 1) * limit;

    const allUsers = await database
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        avatar: users.avatar,
        subscriptionTier: users.subscriptionTier,
        subscriptionStatus: users.subscriptionStatus,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total }] = await database.select({ total: count() }).from(users);

    res.json({
      users: allUsers.map(safeUser),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Admin users list error:", error);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// Get user details
router.get("/users/:id", async (req, res) => {
  try {
    const userId = req.params.id;

    const [user] = await database
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const userSubscriptions = await database
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.createdAt));

    const [docCount] = await database
      .select({ count: count() })
      .from(trackedDocuments)
      .where(eq(trackedDocuments.userId, userId));

    const [exportCount] = await database
      .select({ count: count() })
      .from(exportLogs)
      .where(eq(exportLogs.userId, userId));

    res.json({
      user: safeUser(user),
      subscriptions: userSubscriptions,
      stats: {
        documents: docCount.count,
        exports: exportCount.count,
      },
    });
  } catch (error) {
    console.error("Admin user details error:", error);
    res.status(500).json({ error: "Failed to fetch user details" });
  }
});

// Update user subscription tier (manual override)
router.patch("/users/:id/subscription", (_req, res) => { return res.status(410).json({error:"Use verified payment approval"}); });
router.patch("/legacy-disabled/users/:id/subscription", (_req,res,next)=>{res.status(410).end();}, async (req, res) => {
  try {
    const userId = req.params.id;
    const { tier, status } = req.body;

    if (!["free", "pro"].includes(tier)) {
      return res.status(400).json({ error: "Invalid tier" });
    }

    if (!["active", "cancelled", "expired"].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const [updated] = await database
      .update(users)
      .set({
        subscriptionTier: tier,
        subscriptionStatus: status,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(safeUser(updated));
  } catch (error) {
    console.error("Admin update subscription error:", error);
    res.status(500).json({ error: "Failed to update subscription" });
  }
});

// Update user role
router.patch("/users/:id/role", async (req, res) => {
  try {
    const userId = req.params.id;
    const { role } = req.body;

    if (!["user", "admin"].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }

    // Prevent removing your own admin role
    if (userId === (req.user as any)?.id && role !== "admin") {
      return res.status(400).json({ error: "Cannot remove your own admin role" });
    }

    const [updated] = await database
      .update(users)
      .set({
        role,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(safeUser(updated));
  } catch (error) {
    console.error("Admin update role error:", error);
    res.status(500).json({ error: "Failed to update role" });
  }
});

// Delete user (soft delete by setting status to expired)
router.delete("/users/:id", async (req, res) => {
  try {
    const userId = req.params.id;

    // Prevent deleting your own account
    if (userId === (req.user as any)?.id) {
      return res.status(400).json({ error: "Cannot delete your own account" });
    }

    const [deleted] = await database
      .update(users)
      .set({
        subscriptionStatus: "expired",
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!deleted) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ message: "User deactivated successfully" });
  } catch (error) {
    console.error("Admin delete user error:", error);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

return router;
}
export default createAdminRoutes();
