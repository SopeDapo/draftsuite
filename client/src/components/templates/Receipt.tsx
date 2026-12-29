import { formatCurrency } from "@/lib/currencyFormatter";
import type { ReceiptData } from "@/types/templates";

export function Receipt({ data, logo }: { data: ReceiptData; logo?: string | null }) {
  return <div className="bg-white shadow-lg mx-auto p-8 md:p-16 min-h-[900px] w-full max-w-[794px] text-slate-800">
    <header className="flex justify-between gap-8 border-b-2 border-primary pb-8 mb-10"><div>{logo && <img src={logo} alt="Logo" className="max-w-[140px] max-h-20 object-contain mb-4"/>}<h2 className="font-bold text-xl">{data.businessName}</h2><p className="text-sm whitespace-pre-line text-slate-600">{data.businessAddress}</p><p className="text-sm text-slate-600">{data.businessEmail}</p></div><div className="text-right"><h1 className="text-4xl font-serif font-bold text-primary">RECEIPT</h1><p className="font-mono mt-3">{data.receiptNumber}</p><span className="inline-block mt-3 rounded bg-green-100 text-green-800 px-3 py-1 text-xs font-bold">PAYMENT RECEIVED</span></div></header>
    <section className="grid grid-cols-2 gap-8 mb-10"><div><p className="text-xs font-bold uppercase text-slate-500">Received From</p><p className="font-semibold mt-2">{data.clientName}</p><p className="text-sm whitespace-pre-line text-slate-600">{data.clientAddress}</p></div><div className="text-right"><p className="text-xs font-bold uppercase text-slate-500">Payment Date</p><p className="font-semibold mt-2">{data.paymentDate}</p><p className="text-xs font-bold uppercase text-slate-500 mt-4">Related Invoice</p><p className="font-mono mt-1">{data.relatedInvoiceNumber}</p></div></section>
    <div className="rounded-lg border-2 border-primary/20 bg-primary/5 p-8 text-center mb-10"><p className="text-xs font-bold uppercase text-slate-500">Amount Paid</p><p className="text-4xl font-bold text-primary mt-3">{formatCurrency(data.amountPaid, data.currency)}</p></div>
    <dl className="grid grid-cols-2 gap-y-5 border-y py-6"><dt className="text-slate-500">Payment method</dt><dd className="text-right font-medium">{data.paymentMethod}</dd><dt className="text-slate-500">Payment reference</dt><dd className="text-right font-mono break-all">{data.paymentReference || "—"}</dd></dl>
    {data.notes && <div className="mt-10"><p className="text-xs font-bold uppercase text-slate-500 mb-2">Notes</p><p className="whitespace-pre-line text-sm leading-relaxed">{data.notes}</p></div>}
    <footer className="mt-16 pt-6 border-t text-center text-sm text-slate-500">Thank you. This receipt confirms payment for {data.relatedInvoiceNumber}.</footer>
  </div>;
}
