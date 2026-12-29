export const BILLING_DOCUMENT_TYPES = ["quotation", "invoice", "receipt"] as const;
export type BillingDocumentType = typeof BILLING_DOCUMENT_TYPES[number];
export const BILLING_STATUSES = ["draft", "sent", "unpaid", "paid", "overdue", "cancelled", "finalized"] as const;
export type BillingStatus = typeof BILLING_STATUSES[number];

export interface BillingLineItem { description: string; quantity: number; rate: number; amount: number; }
export interface BillingTotals { subtotal: number; discount: number; tax: number; total: number; }

export function calculateBillingTotals(items: BillingLineItem[], discountRate = 0, taxRate = 0): BillingTotals {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.rate || 0), 0));
  const discount = roundMoney(subtotal * Math.max(0, Number(discountRate || 0)) / 100);
  const taxable = Math.max(0, subtotal - discount);
  const tax = roundMoney(taxable * Math.max(0, Number(taxRate || 0)) / 100);
  return { subtotal, discount, tax, total: roundMoney(taxable + tax) };
}

export function roundMoney(value: number): number { return Math.round((value + Number.EPSILON) * 100) / 100; }
export function formatBillingNumber(type: BillingDocumentType, sequence: number): string {
  const prefix = type === "quotation" ? "QT" : type === "invoice" ? "INV" : "RCT";
  return `${prefix}-${String(sequence).padStart(4, "0")}`;
}

export function moneyToMinorUnits(value: string | number): number {
  const normalized=String(value).trim();
  if(!/^-?\d+(\.\d+)?$/.test(normalized)) throw new Error("Invalid monetary value");
  const negative=normalized.startsWith("-"); const unsigned=negative?normalized.slice(1):normalized; const [whole,fraction=""]=unsigned.split(".");
  const rounded=BigInt(whole)*BigInt(100)+BigInt((fraction+"00").slice(0,2))+(Number((fraction+"000")[2])>=5?BigInt(1):BigInt(0));
  const result=Number(negative?-rounded:rounded); if(!Number.isSafeInteger(result)) throw new Error("Monetary value exceeds safe range"); return result;
}
export function validBillingLineage(sourceType:string,targetType:string){return (sourceType==="quotation"&&targetType==="invoice")||(sourceType==="invoice"&&targetType==="receipt");}

