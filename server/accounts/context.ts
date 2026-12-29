import type { Request } from "express";
import { eq } from "drizzle-orm";
import { accounts } from "@shared/schema";
import { db } from "../db";

export async function accountForUser(userId: string) {
  const [existing] = await db.select().from(accounts).where(eq(accounts.ownerUserId, userId)).limit(1);
  if (existing) return existing;
  const [created] = await db.insert(accounts).values({ ownerUserId: userId }).onConflictDoNothing().returning();
  if (created) return created;
  const [raced] = await db.select().from(accounts).where(eq(accounts.ownerUserId, userId)).limit(1);
  if (!raced) throw new Error("Unable to resolve account context");
  return raced;
}

export async function accountContext(req: Request) {
  const userId = String((req.user as any)?.id || "");
  if (!userId) throw new Error("Authenticated user is required");
  const account = await accountForUser(userId);
  return { userId, accountId: account.id, account };
}

export function ownsAccount(ownerUserId: string, userId: string) {
  return Boolean(ownerUserId && userId && ownerUserId === userId);
}
