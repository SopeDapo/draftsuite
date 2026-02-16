import type { Request, Response, NextFunction } from "express";
import { db } from "../db";
import { users } from "@shared/schema";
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

    // Attach subscription info to request
    (req as any).subscription = {
      tier: user.subscriptionTier || "free",
      status: user.subscriptionStatus || "active",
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
