import { useRoute } from "wouter";
import BillingDocumentEditor from "./BillingDocumentEditor";
import BillingList from "./BillingList";
import Receipts from "./Receipts";
import ReceiptDetail from "./ReceiptDetail";
export const InvoiceList=()=> <BillingList kind="invoice"/>;
export const QuotationList=()=> <BillingList kind="quotation"/>;
export const InvoiceNew=()=> <BillingDocumentEditor kind="invoice"/>;
export const QuotationNew=()=> <BillingDocumentEditor kind="quotation"/>;
export function InvoiceDetail(){const[,p]=useRoute('/billing/invoices/:id');return <BillingDocumentEditor kind="invoice" id={p?.id}/>}
export function QuotationDetail(){const[,p]=useRoute('/billing/quotations/:id');return <BillingDocumentEditor kind="quotation" id={p?.id}/>}
export function ReceiptDetailRoute(){const[,p]=useRoute('/billing/receipts/:id');return <ReceiptDetail id={p?.id||''}/>}
export {Receipts};
