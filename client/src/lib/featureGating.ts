import type { SafeUser as User } from "@shared/safeUser";

export type SubscriptionTier = "free" | "pro";

export interface TierLimits {
  templates: string[];
  pdfToolsEnabled: boolean;
  // Document Tracking Limits
  maxTrackedDocuments: number; // -1 for unlimited
  maxActiveReminders: number; // -1 for unlimited
  clientGroupingEnabled: boolean;
  advancedInsightsEnabled: boolean;
}

// Per-template lifetime allowances for free tier
export interface TemplateAllowances {
  proposal: number;
  invoice: number;
  quotation: number;
  nda: number;
  "service-agreement": number;
  receipt: number;
}

// CONVERSION-OPTIMIZED: 3 total free exports across ALL templates
// This creates urgency and forces upgrade decision within first week
export const FREE_TEMPLATE_ALLOWANCES: TemplateAllowances = {
  "proposal": 1,           // 1 free proposal
  "invoice": 1,            // 1 free invoice
  "quotation": 1,          // 1 free quotation
  "nda": 0,                // 0 free NDAs (watermark immediately)
  "service-agreement": 0,  // 0 free service agreements (watermark immediately)
  "receipt": 1,
};

export const TIER_LIMITS: Record<SubscriptionTier, TierLimits> = {
  free: {
    templates: ["proposal", "invoice", "quotation", "receipt", "nda", "service-agreement"], // Legacy types remain accessible
    pdfToolsEnabled: false, // Only merge, no split/watermark
    // Document Tracking Limits
    maxTrackedDocuments: 10, // Allow 10 active tracked documents
    maxActiveReminders: 5, // Allow 5 active reminders
    clientGroupingEnabled: false, // Pro feature
    advancedInsightsEnabled: false, // Pro feature (completion rate, etc.)
  },
  pro: {
    templates: ["proposal", "service-agreement", "nda", "invoice", "quotation", "receipt"],
    pdfToolsEnabled: true,
    // Document Tracking Limits
    maxTrackedDocuments: -1, // Unlimited
    maxActiveReminders: -1, // Unlimited
    clientGroupingEnabled: true,
    advancedInsightsEnabled: true,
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

// Get free allowance for a specific template
export function getTemplateAllowance(templateType: string): number {
  return FREE_TEMPLATE_ALLOWANCES[templateType as keyof TemplateAllowances] || 0;
}

// Check if user has remaining free exports for this template
export function hasRemainingFreeExports(user: User | null, templateType: string, usageCount: number): boolean {
  const tier = getUserTier(user);
  
  // Pro users always have unlimited
  if (tier === "pro") return true;
  
  // Free users check against template allowance
  const allowance = getTemplateAllowance(templateType);
  return usageCount < allowance;
}

// Get remaining free exports for a template
export function getRemainingFreeExports(user: User | null, templateType: string, usageCount: number): number {
  const tier = getUserTier(user);
  
  // Pro users have unlimited
  if (tier === "pro") return -1;
  
  // Free users get remaining from allowance
  const allowance = getTemplateAllowance(templateType);
  return Math.max(0, allowance - usageCount);
}


export function canUsePdfTools(_user: User | null, _toolType: "merge" | "split" | "extract" | "watermark"): boolean { return true; }

// Determine if watermark should be added based on template usage
export function shouldAddWatermark(user: User | null, templateType: string, usageCount: number): boolean {
  const tier = getUserTier(user);
  
  // Pro users never get watermarks
  if (tier === "pro") return false;
  
  // Free users get watermark after exhausting free allowance
  const allowance = getTemplateAllowance(templateType);
  return usageCount >= allowance;
}

// Get usage summary for all templates
export function getTemplateUsageSummary(templateUsage: Record<string, number>) {
  const templates = ["proposal", "invoice", "quotation", "receipt", "nda", "service-agreement"];
  
  return templates.map(template => {
    const used = templateUsage[template] || 0;
    const allowance = getTemplateAllowance(template);
    const remaining = Math.max(0, allowance - used);
    const hasWatermark = used >= allowance;
    
    return {
      template,
      used,
      allowance,
      remaining,
      hasWatermark,
    };
  });
}

export function getTierFeatures(tier: SubscriptionTier) {
  return TIER_LIMITS[tier];
}

// Document Tracking Feature Gates
export function canTrackMoreDocuments(user: User | null, currentActiveCount: number): boolean {
  const tier = getUserTier(user);
  const limit = TIER_LIMITS[tier].maxTrackedDocuments;
  
  if (limit === -1) return true; // Unlimited
  return currentActiveCount < limit;
}

export function canAddMoreReminders(user: User | null, currentActiveCount: number): boolean {
  const tier = getUserTier(user);
  const limit = TIER_LIMITS[tier].maxActiveReminders;
  
  if (limit === -1) return true; // Unlimited
  return currentActiveCount < limit;
}

export function canUseClientGrouping(user: User | null): boolean {
  const tier = getUserTier(user);
  return TIER_LIMITS[tier].clientGroupingEnabled;
}

export function canViewAdvancedInsights(user: User | null): boolean {
  const tier = getUserTier(user);
  return TIER_LIMITS[tier].advancedInsightsEnabled;
}

export function getTrackingLimits(user: User | null) {
  const tier = getUserTier(user);
  return {
    maxDocuments: TIER_LIMITS[tier].maxTrackedDocuments,
    maxReminders: TIER_LIMITS[tier].maxActiveReminders,
    hasClientGrouping: TIER_LIMITS[tier].clientGroupingEnabled,
    hasAdvancedInsights: TIER_LIMITS[tier].advancedInsightsEnabled,
  };
}

export function getRemainingDocumentSlots(user: User | null, currentActiveCount: number): number {
  const tier = getUserTier(user);
  const limit = TIER_LIMITS[tier].maxTrackedDocuments;
  
  if (limit === -1) return -1; // Unlimited
  return Math.max(0, limit - currentActiveCount);
}

export function getRemainingReminderSlots(user: User | null, currentActiveCount: number): number {
  const tier = getUserTier(user);
  const limit = TIER_LIMITS[tier].maxActiveReminders;
  
  if (limit === -1) return -1; // Unlimited
  return Math.max(0, limit - currentActiveCount);
}
