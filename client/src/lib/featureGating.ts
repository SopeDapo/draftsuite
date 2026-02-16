import type { User } from "@shared/schema";

export type SubscriptionTier = "free" | "pro";

export interface TierLimits {
  templates: string[];
  exportsPerDay: number;
  pdfToolsEnabled: boolean;
  watermarkOnExport: boolean;
}

export const TIER_LIMITS: Record<SubscriptionTier, TierLimits> = {
  free: {
    templates: ["proposal"], // Only Business Proposal
    exportsPerDay: 3,
    pdfToolsEnabled: false, // Only merge, no split/watermark
    watermarkOnExport: true,
  },
  pro: {
    templates: ["proposal", "service-agreement", "nda", "invoice", "quotation"],
    exportsPerDay: -1, // Unlimited
    pdfToolsEnabled: true,
    watermarkOnExport: false,
  },
};

export function getUserTier(user: User | null): SubscriptionTier {
  if (!user) return "free";
  return (user.subscriptionTier as SubscriptionTier) || "free";
}

export function canAccessTemplate(user: User | null, templateType: string): boolean {
  const tier = getUserTier(user);
  return TIER_LIMITS[tier].templates.includes(templateType);
}

export function canExportToday(user: User | null, exportsToday: number): boolean {
  const tier = getUserTier(user);
  const limit = TIER_LIMITS[tier].exportsPerDay;
  
  if (limit === -1) return true; // Unlimited
  return exportsToday < limit;
}

export function canUsePdfTools(user: User | null, toolType: "merge" | "split" | "watermark"): boolean {
  const tier = getUserTier(user);
  
  // Merge is available to everyone
  if (toolType === "merge") return true;
  
  // Split and watermark only for pro
  return TIER_LIMITS[tier].pdfToolsEnabled;
}

export function shouldAddWatermark(user: User | null): boolean {
  const tier = getUserTier(user);
  return TIER_LIMITS[tier].watermarkOnExport;
}

export function getRemainingExports(user: User | null, exportsToday: number): number {
  const tier = getUserTier(user);
  const limit = TIER_LIMITS[tier].exportsPerDay;
  
  if (limit === -1) return -1; // Unlimited
  return Math.max(0, limit - exportsToday);
}

export function getTierFeatures(tier: SubscriptionTier) {
  return TIER_LIMITS[tier];
}
