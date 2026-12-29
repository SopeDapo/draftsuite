import {assertCleanEphemeral,QuarantineError} from '../security/uploadQuarantine';
import {validateRequestFile} from '../documentRequests/fileStorage';
﻿import type { Express } from "express";
import { eq } from "drizzle-orm";
import { businessProfiles } from "@shared/schema";
import { db } from "../db";
import { requireAuth } from "../middleware/requireAuth";
import { businessProfileInputSchema } from "../documents/validation";
import { buildBusinessProfileValues } from "../documents/domain";
import { accountForUser } from "../accounts/context";

export function registerBusinessProfileRoutes(app: Express) {
  app.get("/api/business-profile", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      const [profile] = await db.select().from(businessProfiles).where(eq(businessProfiles.accountId, account.id)).limit(1);
      res.json(profile ?? null);
    } catch (error) {
      console.error("Error fetching business profile:", error);
      res.status(500).json({ error: "Failed to fetch business profile" });
    }
  });

  app.put("/api/business-profile", requireAuth, async (req, res) => {
    const parsed = businessProfileInputSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid business profile", details: parsed.error.flatten() });
    try {
      const userId = (req.user as any).id;
      const account = await accountForUser(userId);
      if(parsed.data.logo){const match=/^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(parsed.data.logo);if(!match)return res.status(400).json({error:'Invalid logo image'});const bytes=Buffer.from(match[2],'base64'),ext=match[1].includes('png')?'png':match[1].includes('webp')?'webp':'jpg';if(!validateRequestFile(bytes,'logo.'+ext,match[1]).ok)return res.status(400).json({error:'Invalid logo image content'});await assertCleanEphemeral(bytes);}
      const [profile] = await db.insert(businessProfiles).values({ ...buildBusinessProfileValues(userId, parsed.data), accountId: account.id })
        .onConflictDoUpdate({ target: businessProfiles.accountId, set: { ...parsed.data, updatedAt: new Date() } }).returning();
      res.json(profile);
    } catch (error) {
      if(error instanceof QuarantineError)return res.status(error.status).json({error:error.message});
      console.error('Error saving business profile');
      res.status(500).json({ error: "Failed to save business profile" });
    }
  });
}



