import type { TemplateData, TemplateType } from "@/types/templates";

export interface BusinessProfileData {
  businessName: string; logo?: string | null; email?: string | null; phone?: string | null;
  website?: string | null; address?: string | null; defaultCurrency: string;
  taxIdentifier?: string | null; defaultPaymentTerms?: string | null; accentColor?: string | null;
}

const contactBlock = (profile: BusinessProfileData) =>
  [profile.businessName, profile.address, profile.email, profile.phone].filter(Boolean).join("\n");

export function applyBusinessProfile(type: TemplateType, data: TemplateData, profile: BusinessProfileData): TemplateData {
  switch (type) {
    case "proposal": return { ...data, preparedBy: contactBlock(profile) } as TemplateData;
    case "service-agreement": return { ...data, providerName: profile.businessName, providerAddress: profile.address || "" } as TemplateData;
    case "nda": return { ...data, disclosingParty: profile.businessName, disclosingAddress: profile.address || "" } as TemplateData;
    case "invoice": return { ...data, billFrom: profile.businessName, billFromAddress: profile.address || "", billFromEmail: profile.email || "", currency: profile.defaultCurrency, notes: profile.defaultPaymentTerms || (data as any).notes } as TemplateData;
    case "quotation": return { ...data, companyName: profile.businessName, companyAddress: profile.address || "", companyEmail: profile.email || "", companyPhone: profile.phone || "", currency: profile.defaultCurrency, terms: profile.defaultPaymentTerms || (data as any).terms } as TemplateData;
    case "receipt": return { ...data, businessName: profile.businessName, businessAddress: profile.address || "", businessEmail: profile.email || "", currency: profile.defaultCurrency } as TemplateData;
  }
}
