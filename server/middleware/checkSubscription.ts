import { hasPro } from "../services/subscriptionPolicy";
import type { Request, Response, NextFunction } from "express";
import { db } from "../db";
import { users, subscriptions } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function checkSubscription(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated() || !req.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, (req.user as any).id))
      .limit(1);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const [record] = await db.select().from(subscriptions).where(eq(subscriptions.userId, user.id)).limit(1);
    const active = hasPro(record);
    // Paid access is derived from the period, never a cached user flag.
    (req as any).subscription = {
      tier: active ? "pro" : "free",
      status: active ? "active" : "expired",
    };

    next();
  } catch (error) {
    console.error("Subscription check error:", error);
    res.status(500).json({ error: "Failed to check subscription" });
  }
}

export function requireProTier(req: Request, res: Response, next: NextFunction) {
  const subscription = (req as any).subscription;

  if (!subscription || subscription.tier !== "pro") {
    return res.status(403).json({ 
      error: "Pro subscription required",
      message: "This feature requires a Pro subscription. Please upgrade to continue."
    });
  }

  next();
}
