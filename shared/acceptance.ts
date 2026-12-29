export function contextualTemplate(value: string | null): "invoice" | "quotation" {
  return value === "quotation" ? "quotation" : "invoice";
}

export function contextualClientFields(type: "invoice" | "quotation", client: { name: string; address?: string | null }) {
  return type === "quotation"
    ? { clientName: client.name, clientAddress: client.address || "" }
    : { billTo: client.name, billToAddress: client.address || "" };
}

export function needsBusinessProfile(profile: { businessName?: string | null } | null | undefined) {
  return !profile?.businessName?.trim();
}

export function billingDocumentMutationError(document: { templateType: string; status: string; finalizedAt?: Date | string | null }) {
  if (document.templateType === "receipt" && document.finalizedAt) return "Finalized receipts cannot be edited";
  if (document.templateType === "invoice" && document.status === "paid") return "Paid invoices are immutable";
  return null;
}
