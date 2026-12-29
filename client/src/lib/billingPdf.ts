import { jsPDF } from "jspdf";
import * as autoTableModule from "jspdf-autotable";
import { calculateBillingTotals } from "@shared/billing";

export type BillingPdfType = "quotation" | "invoice" | "receipt";
const autoTableCandidate: any = autoTableModule as any;
const autoTable = [autoTableCandidate, autoTableCandidate.default, autoTableCandidate.default?.default]
  .find((candidate) => typeof candidate === "function") as typeof import("jspdf-autotable").default;

function addWrapped(pdf: jsPDF, text: unknown, x: number, y: number, width: number) {
  const lines = pdf.splitTextToSize(String(text || ""), width);
  for (const line of lines) { if (y > 280) { pdf.addPage(); y = 20; } pdf.text(line, x, y); y += 4.5; }
  return y;
}

export function renderBillingPdf(pdf: jsPDF, type: BillingPdfType, data: Record<string, any>, logo?: string | null, accentColor?: string | null) {
  const currency = data.currency || "USD"; let y = 18;
  const brand = /^#[0-9a-f]{6}$/i.test(accentColor || "") ? [1,3,5].map(i=>parseInt(accentColor!.slice(i,i+2),16)) : [21,36,59];
  if (logo && /^data:image\//.test(logo)) { try { const image=pdf.getImageProperties(logo); const scale=Math.min(32/image.width,16/image.height); pdf.addImage(logo, image.fileType, 15, y, image.width*scale, image.height*scale); } catch { /* invalid logo does not break export */ } }
  const label = type === "quotation" ? "QUOTATION" : type === "invoice" ? "INVOICE" : "RECEIPT";
  const number = data.quoteNumber || data.invoiceNumber || data.receiptNumber || "";
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(24); pdf.text(label, 195, y + 5, { align: "right" });
  pdf.setFontSize(10); const numberLines=pdf.splitTextToSize(String(number),130); pdf.text(numberLines, 195, y + 12, { align: "right" }); y += Math.max(30,18+numberLines.length*5);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9);

  if (type === "receipt") {
    y = addWrapped(pdf, `${data.businessName || ""}\n${data.businessAddress || ""}\n${data.businessEmail || ""}`, 15, y, 85);
    y += 8; pdf.setFont("helvetica", "bold"); pdf.text("RECEIVED FROM", 15, y); y += 6; pdf.setFont("helvetica", "normal");
    y = addWrapped(pdf, `${data.clientName || ""}\n${data.clientAddress || ""}`, 15, y, 180); y += 8;
    if(y>245){pdf.addPage();y=20;} pdf.setFillColor(245,247,250); pdf.setDrawColor(brand[0],brand[1],brand[2]); pdf.roundedRect(15, y, 180, 26, 2, 2, "FD");
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(18); pdf.text(`${currency} ${Number(data.amountPaid || 0).toFixed(2)}`, 105, y + 16, { align: "center" }); y += 36;
    pdf.setFontSize(9); y = addWrapped(pdf, `Payment date: ${data.paymentDate || ""}\nPayment method: ${data.paymentMethod || ""}\nReference: ${data.paymentReference || "—"}\nRelated invoice: ${data.relatedInvoiceNumber || ""}`, 15, y, 180);
    y += 8; pdf.setFont("helvetica", "normal"); addWrapped(pdf, data.notes, 15, y, 180); return pdf;
  }

  const from = type === "invoice" ? `${data.billFrom || ""}\n${data.billFromAddress || ""}\n${data.billFromEmail || ""}` : `${data.companyName || ""}\n${data.companyAddress || ""}\n${data.companyEmail || ""}\n${data.companyPhone || ""}`;
  const client = type === "invoice" ? `${data.billTo || ""}\n${data.billToAddress || ""}` : `${data.clientName || ""}\n${data.clientAddress || ""}`;
  pdf.setFont("helvetica", "bold"); pdf.text("FROM", 15, y); y += 5; pdf.setFont("helvetica", "normal");
  y = addWrapped(pdf, from, 15, y, 180) + 5;
  if (y > 270) { pdf.addPage(); y = 20; }
  pdf.setFont("helvetica", "bold"); pdf.text(type === "invoice" ? "BILL TO" : "PREPARED FOR", 15, y); y += 5; pdf.setFont("helvetica", "normal");
  y = addWrapped(pdf, client, 15, y, 180) + 8;
  const items = (data.items || []).map((item: any) => ({ description: String(item.description || ""), quantity: Number(item.quantity || 0), rate: Number(item.rate ?? item.unitPrice ?? 0), amount: Number(item.quantity || 0) * Number(item.rate ?? item.unitPrice ?? 0) }));
  autoTable(pdf, { startY: y, margin: { left: 15, right: 15 }, head: [["Description", "Qty", "Rate", "Amount"]], body: items.map((item: any) => [item.description, item.quantity, `${currency} ${item.rate.toFixed(2)}`, `${currency} ${item.amount.toFixed(2)}`]), theme: "grid", headStyles: { fillColor: brand as [number,number,number] }, columnStyles:{0:{cellWidth:90},1:{halign:"right"},2:{halign:"right"},3:{halign:"right"}}, styles: { fontSize: 8, cellPadding: 2.5 }, rowPageBreak: "avoid" });
  y = (pdf as any).lastAutoTable.finalY + 8; if (y > 250) { pdf.addPage(); y = 20; }
  const totals = calculateBillingTotals(items, data.discountRate, data.taxRate); pdf.setFont("helvetica", "normal"); pdf.setFontSize(9);
  for (const line of [`Subtotal: ${currency} ${totals.subtotal.toFixed(2)}`, `Discount (${Number(data.discountRate || 0)}%): -${currency} ${totals.discount.toFixed(2)}`, `Tax (${Number(data.taxRate || 0)}%): ${currency} ${totals.tax.toFixed(2)}`]) { pdf.text(line, 195, y, { align: "right" }); y += 5; }
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(12); pdf.text(`Total: ${currency} ${totals.total.toFixed(2)}`, 195, y, { align: "right" }); y += 12;
  const sections = [["NOTES", data.notes], ["PAYMENT TERMS", data.paymentTerms || data.terms], ["PAYMENT INSTRUCTIONS", data.paymentInstructions]];
  for (const [heading, value] of sections) if (value) { if (y > 265) { pdf.addPage(); y = 20; } pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); pdf.text(heading, 15, y); y += 5; pdf.setFont("helvetica", "normal"); y = addWrapped(pdf, value, 15, y, 180) + 5; }
  if (type === "invoice" && data.status === "paid") { pdf.setTextColor(34, 197, 94); pdf.setFont("helvetica", "bold"); pdf.setFontSize(22); pdf.text("PAID", 105, 285, { align: "center" }); }
  return pdf;
}

export function createBillingPdf(type: BillingPdfType, data: Record<string, any>, logo?: string | null, accentColor?: string | null) {
  return renderBillingPdf(new jsPDF({ unit: "mm", format: "a4" }), type, data, logo, accentColor);
}
