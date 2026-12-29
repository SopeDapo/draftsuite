import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { billingNumberCounters, trackedDocuments } from "@shared/schema";
import { formatBillingNumber, type BillingDocumentType } from "@shared/billing";
import { db } from "../db";
import { accountForUser } from "../accounts/context";

const numberField = { quotation: "quoteNumber", invoice: "invoiceNumber", receipt: "receiptNumber" } as const;

export async function allocateBillingNumber(userId: string, type: BillingDocumentType): Promise<string> {
  const account = await accountForUser(userId);
  const [counter] = await db.insert(billingNumberCounters).values({ userId, accountId: account.id, documentType: type, lastNumber: 1 })
    .onConflictDoUpdate({ target: [billingNumberCounters.accountId, billingNumberCounters.documentType], set: { lastNumber: sql`${billingNumberCounters.lastNumber} + 1`, updatedAt: new Date() } })
    .returning({ value: billingNumberCounters.lastNumber });
  return formatBillingNumber(type, counter.value);
}

function scaledDecimal(value: unknown, scale: number, label: string) {
  const text = String(value ?? "0").trim();
  if (!/^\d+(?:\.\d+)?$/.test(text)) throw new Error(`${label} must be a non-negative decimal`);
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > scale) throw new Error(`${label} has too many decimal places`);
  const result = Number(whole) * 10 ** scale + Number((fraction + "0".repeat(scale)).slice(0, scale));
  if (!Number.isSafeInteger(result)) throw new Error(`${label} is too large`);
  return result;
}

const money = (minor: number) => minor / 100;

/** The single authoritative, integer-based calculation used by all quotation/invoice writes. */
export function authoritativeBillingContent(type: "quotation" | "invoice", input: Record<string, any>, documentNumber: string) {
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 200) throw new Error("At least one valid line item is required");
  let subtotalMinor = 0;
  const items = input.items.map((item: any, index: number) => {
    const description = String(item?.description ?? "").trim();
    if (!description || description.length > 500) throw new Error(`Line item ${index + 1} needs a valid description`);
    const quantityScaled = scaledDecimal(item?.quantity, 4, `Line item ${index + 1} quantity`);
    const rateMinor = scaledDecimal(item?.rate ?? item?.unitPrice, 2, `Line item ${index + 1} rate`);
    if (quantityScaled === 0) throw new Error(`Line item ${index + 1} quantity must be greater than zero`);
    const amountMinor = Math.round(quantityScaled * rateMinor / 10000);
    subtotalMinor += amountMinor;
    return type === "quotation" ? { description, quantity: quantityScaled / 10000, unitPrice: money(rateMinor), total: money(amountMinor) } : { description, quantity: quantityScaled / 10000, rate: money(rateMinor), amount: money(amountMinor) };
  });
  const discountBps = scaledDecimal(input.discountRate ?? 0, 2, "Discount rate");
  const taxBps = scaledDecimal(input.taxRate ?? 0, 2, "Tax rate");
  if (discountBps > 10000 || taxBps > 100000) throw new Error("Discount or tax rate is outside the supported range");
  const discountMinor = Math.round(subtotalMinor * discountBps / 10000);
  const taxableMinor = subtotalMinor - discountMinor;
  const taxMinor = Math.round(taxableMinor * taxBps / 10000);
  const totalMinor = taxableMinor + taxMinor;
  if (!Number.isSafeInteger(totalMinor)) throw new Error("Billing total is too large");
  const currency = String(input.currency || "USD").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Currency must be a three-letter ISO code");
  const totals = { subtotal: money(subtotalMinor), discount: money(discountMinor), tax: money(taxMinor), total: money(totalMinor) };
  return { content: { ...input, [numberField[type]]: documentNumber, currency, items, ...totals }, amountMinor: totalMinor, currency, displayAmount: totals.total.toFixed(2) };
}

export function canonicalizeBillingContent(type: BillingDocumentType, input: Record<string, any>, documentNumber: string) {
  if (type === "receipt") return { ...input, receiptNumber: documentNumber };
  return authoritativeBillingContent(type, input, documentNumber).content;
}

export async function findOwnedDocument(id: string, accountId: string) {
  const [document] = await db.select().from(trackedDocuments).where(and(eq(trackedDocuments.id, id), eq(trackedDocuments.accountId, accountId))).limit(1);
  return document ?? null;
}

export function billingTitle(type: BillingDocumentType, number: string) {
  return `${type === "quotation" ? "Quotation" : type === "invoice" ? "Invoice" : "Receipt"} ${number}`;
}

export function trackingToken() { return crypto.randomBytes(16).toString("hex"); }