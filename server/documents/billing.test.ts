import test from "node:test";
import assert from "node:assert/strict";
import { calculateBillingTotals, formatBillingNumber } from "../../shared/billing";
import { canonicalizeBillingContent } from "./billingService";
import { createBillingPdf } from "../../client/src/lib/billingPdf";

const item = { description: "Professional services", quantity: 2, rate: 125, amount: 250 };
const base = { currency: "USD", items: [item], discountRate: 10, taxRate: 20, notes: "Thank you", paymentTerms: "Due in 14 days", paymentInstructions: "Bank transfer", billFrom: "Acme", billFromAddress: "1 Main St", billTo: "Client", billToAddress: "2 Client St", companyName: "Acme", companyAddress: "1 Main St", clientName: "Client", clientAddress: "2 Client St" };

test("invoice totals apply discount before tax", () => { assert.deepEqual(calculateBillingTotals([item], 10, 20), { subtotal: 250, discount: 25, tax: 45, total: 270 }); });
test("billing numbering is unique by sequence and type", () => { assert.equal(formatBillingNumber("quotation", 1), "QT-0001"); assert.equal(formatBillingNumber("invoice", 1), "INV-0001"); assert.notEqual(formatBillingNumber("invoice", 1), formatBillingNumber("invoice", 2)); });
test("quotation conversion canonicalizes copied pricing under a new invoice number", () => { const invoice = canonicalizeBillingContent("invoice", { ...base, invoiceNumber: "old" }, "INV-0042"); assert.equal(invoice.invoiceNumber, "INV-0042"); assert.equal(invoice.total, 270); });
test("quotation and invoice creation canonicalize line items and totals", () => {
  const quote = canonicalizeBillingContent("quotation", { ...base, items: [{ description: "Work", quantity: 3, unitPrice: 40 }] }, "QT-0001");
  const invoice = canonicalizeBillingContent("invoice", base, "INV-0001");
  assert.deepEqual(quote.items[0], { description: "Work", quantity: 3, unitPrice: 40, total: 120 });
  assert.equal(quote.quoteNumber, "QT-0001"); assert.equal(invoice.invoiceNumber, "INV-0001");
});
test("paid invoice receipt data retains the invoice relationship and payment", () => {
  const receipt = canonicalizeBillingContent("receipt", { relatedInvoiceNumber: "INV-0007", amountPaid: 270, paymentMethod: "Bank Transfer", paymentReference: "PAY-7" }, "RCT-0003");
  assert.deepEqual({ receiptNumber: receipt.receiptNumber, invoice: receipt.relatedInvoiceNumber, amount: receipt.amountPaid }, { receiptNumber: "RCT-0003", invoice: "INV-0007", amount: 270 });
});

const fixtures = [
  ["simple quotation", "quotation", { ...base, quoteNumber: "QT-0001" }],
  ["complex quotation", "quotation", { ...base, quoteNumber: "QT-0002", items: Array.from({ length: 25 }, (_, i) => ({ ...item, description: `Service ${i + 1}` })) }],
  ["simple invoice", "invoice", { ...base, invoiceNumber: "INV-0001" }],
  ["multi-page invoice", "invoice", { ...base, invoiceNumber: "INV-0002", items: Array.from({ length: 30 }, (_, i) => ({ ...item, description: `Detailed professional service line ${i + 1}` })) }],
  ["invoice tax and discount", "invoice", { ...base, invoiceNumber: "INV-0003", taxRate: 15, discountRate: 7.5 }],
  ["paid invoice", "invoice", { ...base, invoiceNumber: "INV-0004", status: "paid" }],
  ["receipt", "receipt", { receiptNumber: "RCT-0001", relatedInvoiceNumber: "INV-0004", businessName: "Acme", businessAddress: "1 Main St", clientName: "Client", clientAddress: "2 Client St", amountPaid: 270, currency: "USD", paymentDate: "2026-09-04", paymentMethod: "Bank Transfer", paymentReference: "PAY-1", notes: "Paid" }],
  ["long content", "invoice", { ...base, invoiceNumber: "INV-0005", billFromAddress: "Long address ".repeat(40), billToAddress: "Client address ".repeat(40), notes: "Long notes paragraph. ".repeat(150) }],
] as const;

for (const [name, type, data] of fixtures) test(`billing PDF fixture: ${name}`, () => { const pdf = createBillingPdf(type, data); const bytes = pdf.output("arraybuffer").byteLength; assert.ok(bytes > 2000); if (name === "multi-page invoice" || name === "long content") assert.ok(pdf.getNumberOfPages() >= 2); });
