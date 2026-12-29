import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MarkAsPaidDialog } from "@/components/MarkAsPaidDialog";
import { SendDocumentEmailDialog } from "@/components/SendDocumentEmailDialog";
import { useBusinessProfile } from "@/hooks/useBusinessProfile";
import { useClients, type Client } from "@/hooks/useClients";
import { useToast } from "@/hooks/use-toast";
import { BillingDraftLifecycle, meaningfulBillingItem } from "@/lib/billingDraftLifecycle";
import { applyBusinessProfile } from "@/lib/businessProfilePrefill";
import { calculateBillingTotals } from "@shared/billing";
import type { InvoiceData, QuotationData } from "@/types/templates";
import { Plus, Trash2 } from "lucide-react";

type Kind = "invoice" | "quotation";
type Data = InvoiceData | QuotationData;
type StoredDocument = { id: string; templateType: Kind; status: string; documentNumber: string; sourceDocumentId?: string | null; content: Data; finalizedAt?: string | null; clientName?: string; amount?: string; };
const today = () => new Date().toISOString().slice(0, 10);
const later = () => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
function blank(kind: Kind): Data {
  if (kind === "invoice") return { invoiceNumber: "Assigned when saved", date: today(), dueDate: later(), billFrom: "", billFromAddress: "", billFromEmail: "", billTo: "", billToAddress: "", items: [{ description: "Service", quantity: 1, rate: 0, amount: 0 }], notes: "", taxRate: 0, discountRate: 0, paymentTerms: "", paymentInstructions: "", currency: "USD" };
  return { quoteNumber: "Assigned when saved", date: today(), validUntil: later(), companyName: "", companyAddress: "", companyEmail: "", companyPhone: "", clientName: "", clientAddress: "", items: [{ description: "Service", quantity: 1, unitPrice: 0, total: 0 }], notes: "", terms: "", taxRate: 0, discountRate: 0, paymentInstructions: "", currency: "USD" };
}
function editableContent(kind: Kind, content: unknown): Data | null {
  if (!content || typeof content !== "object" || !Array.isArray((content as any).items)) return null;
  return { ...blank(kind), ...(content as Data), items: (content as Data).items } as Data;
}
const recoveryKey = "clientdocs_billing_recovery";
function recovery(action: "put" | "clear", key: string, data?: Data) {
  const all = JSON.parse(localStorage.getItem(recoveryKey) || "{}");
  if (action === "put") all[key] = { data, updatedAt: new Date().toISOString() }; else delete all[key];
  Object.keys(all).length ? localStorage.setItem(recoveryKey, JSON.stringify(all)) : localStorage.removeItem(recoveryKey);
}

export default function BillingDocumentEditor({ kind, id }: { kind: Kind; id?: string }) {
  const [, navigate] = useLocation(); const { toast } = useToast(); const { profile, loading: profileLoading } = useBusinessProfile(); const { fetchClients } = useClients();
  const [clients, setClients] = useState<Client[]>([]); const [data, setData] = useState<Data>(() => blank(kind)); const [document, setDocument] = useState<StoredDocument | null>(null);
  const [ready, setReady] = useState(false); const [recoveryAvailable, setRecoveryAvailable] = useState(false); const [saveState, setSaveState] = useState<"idle"|"saving"|"saved"|"error">("idle"); const [preview, setPreview] = useState(false); const [paymentOpen, setPaymentOpen] = useState(false); const [sendOpen, setSendOpen] = useState(false);
  const dataRef = useRef(data); dataRef.current = data;
  const lifecycle = useRef<BillingDraftLifecycle<Data> | null>(null);
  const listPath = `/billing/${kind === "invoice" ? "invoices" : "quotations"}`;
  const name = kind === "invoice" ? "Invoice" : "Quotation";
  const locked = document?.status === "paid" || Boolean(document?.finalizedAt);

  useEffect(() => { void fetchClients().then(value => setClients(value || [])); }, [fetchClients]);
  useEffect(() => {
    let live = true;
    async function initialize() {
      if (id) {
        const response = await fetch(`/api/documents/${id}`, { credentials: "include" });
        if (!response.ok) { toast({ title: `${name} unavailable`, variant: "destructive" }); navigate(listPath); return; }
        const loaded = await response.json();
        if (loaded.templateType !== kind) { navigate(`/billing/${loaded.templateType === "receipt" ? "receipts" : `${loaded.templateType}s`}/${loaded.id}`, { replace: true }); return; }
        const loadedContent = editableContent(kind, loaded.content);
        if (!loadedContent) { toast({ title: `${name} has no editable content`, description: "This incomplete legacy record cannot be opened.", variant: "destructive" }); navigate(listPath, { replace: true }); return; }
        if (!live) return; setDocument(loaded); setData(loadedContent); setSaveState("saved"); setReady(true);
      } else if (!profileLoading) {
        let initial = profile ? applyBusinessProfile(kind, blank(kind), profile) as Data : blank(kind);
        const requestedClient = new URLSearchParams(window.location.search).get("client");
        if (requestedClient) {
          const response = await fetch(`/api/clients/${encodeURIComponent(requestedClient)}`, { credentials: "include" });
          if (response.ok) { const { client } = await response.json(); initial = kind === "invoice" ? { ...(initial as InvoiceData), billTo: client.name, billToAddress: client.address || "" } : { ...(initial as QuotationData), clientName: client.name, clientAddress: client.address || "" }; }
        }
        if (!live) return; setData(initial); setRecoveryAvailable(Boolean(JSON.parse(localStorage.getItem(recoveryKey) || "{}")[`new-${kind}`])); setReady(true);
      }
    }
    void initialize(); return () => { live = false; };
  }, [id, kind, profileLoading, profile]);

  useEffect(() => {
    if (!ready || lifecycle.current) return;
    lifecycle.current = new BillingDraftLifecycle<Data>({
      async create(content) {
        setSaveState("saving"); const clientName = kind === "invoice" ? (content as InvoiceData).billTo : (content as QuotationData).clientName;
        const response = await fetch("/api/documents", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ templateType: kind, title: `New ${name}`, clientName, status: "draft", content }) });
        if (!response.ok) { setSaveState("error"); throw new Error((await response.json().catch(()=>({}))).error || "Unable to save"); }
        const saved = await response.json(); setDocument(saved); setData(saved.content); setSaveState("saved"); navigate(`${listPath}/${saved.id}`, { replace: true }); return { id: saved.id, data: saved.content };
      },
      async update(documentId, content) {
        setSaveState("saving"); const response = await fetch(`/api/documents/${documentId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ content, dueDate: kind === "invoice" ? (content as InvoiceData).dueDate : (content as QuotationData).validUntil }) });
        if (!response.ok) { setSaveState("error"); throw new Error((await response.json().catch(()=>({}))).error || "Unable to save"); } const saved = await response.json(); setDocument(saved); setSaveState("saved"); return { id: saved.id, data: saved.content };
      }, recover(key, content) { recovery("put", key === "new" ? `new-${kind}` : key, content); }, clearRecovery(key) { recovery("clear", key === "new" ? `new-${kind}` : key); }
    }, id);
    return () => lifecycle.current?.dispose();
  }, [ready, id, kind]);

  const items = data.items.map(item => ({ description: item.description, quantity: Number(item.quantity || 0), rate: Number("rate" in item ? item.rate : item.unitPrice || 0), amount: 0 }));
  const totals = useMemo(() => calculateBillingTotals(items, data.discountRate, data.taxRate), [data]);
  function commit(next: Data, intent: boolean) { setData(next); dataRef.current = next; if ((intent || lifecycle.current?.hasIntent) && !locked) { setSaveState("saving"); lifecycle.current?.markIntent(next); } }
  const commercial = data.items.some(meaningfulBillingItem);
  async function saveNow(): Promise<string | undefined> { if (!commercial) { toast({ title: "Add a meaningful line item", description: "Description, quantity and rate are required.", variant: "destructive" }); return; } try { lifecycle.current?.markIntent(dataRef.current); return await lifecycle.current?.save(dataRef.current); } catch (error) { setSaveState("error"); toast({ title: "Unable to save", description: String((error as Error).message), variant: "destructive" }); } }
  function clientChanged(value: string) { const selected = clients.find(client => client.id === value); if (!selected) return; commit(kind === "invoice" ? { ...(data as InvoiceData), billTo: selected.name, billToAddress: selected.address || "" } : { ...(data as QuotationData), clientName: selected.name, clientAddress: selected.address || "" }, true); }
  function itemChanged(index: number, field: "description"|"quantity"|"rate", value: string) { const nextItems = data.items.map((item, position) => position === index ? { ...item, [field === "rate" && kind === "quotation" ? "unitPrice" : field]: field === "description" ? value : Number(value) } : item) as any; const next = { ...data, items: nextItems } as Data; commit(next, meaningfulBillingItem(nextItems[index])); }
  async function download() { const savedId = document?.id || await saveNow(); if (!savedId) return; const response = await fetch(`/api/documents/${savedId}`, { credentials: "include" }); if (!response.ok) return toast({ title: "Unable to download", variant: "destructive" }); const saved = await response.json(); const { createBillingPdf } = await import("@/lib/billingPdf"); createBillingPdf(kind, { ...saved.content, status: saved.status }, profile?.logo,profile?.accentColor).save(`${saved.documentNumber}.pdf`); }
async function send(recipientEmail:string,message:string) { const savedId=document?.id||await saveNow();if(!savedId)return false;const response=await fetch(`/api/documents/${savedId}`,{credentials:"include"});if(!response.ok)return false;const saved=await response.json();const{createBillingPdf}=await import("@/lib/billingPdf");const pdfBase64=createBillingPdf(kind,saved.content,profile?.logo,profile?.accentColor).output("dataurlstring");const delivered=await fetch("/api/email/send-document",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify({recipientEmail,message,documentTitle:saved.title,documentType:name,pdfBase64,trackingToken:saved.trackingToken})});if(!delivered.ok)return false;const updated=await fetch(`/api/documents/${savedId}`,{method:"PATCH",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify({status:"sent"})});if(updated.ok)setDocument(await updated.json());return true; }
  async function convert() { if (!document) return; const response = await fetch(`/api/billing/quotations/${document.id}/convert`, { method: "POST", credentials: "include" }); const result = await response.json(); if (response.ok) navigate(`/billing/invoices/${result.id}`); else toast({ title: "Could not convert", description: result.error, variant: "destructive" }); }
  async function recordPayment(payment: { paymentMethod:string; paymentReference:string; paymentNotes:string; paidAt:string }) { if (!document) return; const response = await fetch(`/api/billing/invoices/${document.id}/pay`, { method:"POST", headers:{"Content-Type":"application/json"}, credentials:"include", body:JSON.stringify(payment) }); if (response.ok) setDocument(await response.json()); else toast({ title:"Could not record payment", description:(await response.json()).error, variant:"destructive" }); }
  async function receipt() { if (!document) return; const response = await fetch(`/api/billing/invoices/${document.id}/receipt`, { method:"POST", credentials:"include" }); const result=await response.json(); if (response.ok || result.document) navigate(`/billing/receipts/${(result.document || result).id}`); else toast({title:"Could not open receipt",description:result.error,variant:"destructive"}); }
  if (!ready) return <DashboardLayout><p>Loading {name.toLowerCase()}â€¦</p></DashboardLayout>;
  const number = document?.documentNumber || `New ${name}`;
  return <DashboardLayout><div className="space-y-6 max-w-5xl"><header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><Link href={listPath} className="text-sm text-muted-foreground hover:underline">â† {name}s</Link><h1 className="text-3xl font-serif font-bold">{number}</h1><p className="text-muted-foreground">{document ? <span className="capitalize">{document.status}</span> : `Create a focused ${name.toLowerCase()}. Nothing is saved until meaningful input.`}</p></div><div className="flex flex-wrap gap-2 items-center">{saveState !== "idle" && <span aria-live="polite" className={saveState === "error" ? "text-destructive" : "text-muted-foreground"}>{saveState === "saving" ? "Savingâ€¦" : saveState === "saved" ? "Saved" : "Unable to save â€” Retry"}</span>}{!locked && <Button variant="outline" onClick={()=>void saveNow()}>{saveState === "error" ? "Retry" : "Save Draft"}</Button>}<Button variant="outline" onClick={()=>setPreview(true)}>Preview</Button>{!locked&&<Button variant="outline" onClick={()=>setSendOpen(true)}>Send</Button>}<Button onClick={()=>void download()}>Download PDF</Button></div></header>
  {recoveryAvailable && !document && <Card className="border-amber-500/40"><CardContent className="p-4 flex flex-wrap justify-between gap-3"><div><strong>Interrupted edit available</strong><p className="text-sm text-muted-foreground">Restore your browser recovery copy only if you want to continue it.</p></div><Button variant="outline" onClick={()=>{const saved=JSON.parse(localStorage.getItem(recoveryKey)||"{}")[`new-${kind}`];if(saved?.data){setData(saved.data);dataRef.current=saved.data;setRecoveryAvailable(false);lifecycle.current?.markIntent(saved.data)}}}>Recover draft</Button></CardContent></Card>}
  <Card><CardHeader><CardTitle>{name} details</CardTitle></CardHeader><CardContent className="grid sm:grid-cols-2 gap-4"><div><Label>Client</Label><select disabled={locked} className="w-full h-10 border rounded px-3" defaultValue="" onChange={e=>clientChanged(e.target.value)}><option value="">Select client</option>{clients.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></div><div><Label>Currency</Label><Input disabled={locked} maxLength={3} value={data.currency} onChange={e=>commit({...data,currency:e.target.value.toUpperCase()} as Data,false)}/></div><div><Label>Issue date</Label><Input disabled={locked} type="date" value={data.date} onChange={e=>commit({...data,date:e.target.value} as Data,false)}/></div><div><Label>{kind === "invoice" ? "Due date" : "Valid until"}</Label><Input disabled={locked} type="date" value={kind === "invoice" ? (data as InvoiceData).dueDate : (data as QuotationData).validUntil} onChange={e=>commit(kind === "invoice" ? {...data,dueDate:e.target.value} as Data : {...data,validUntil:e.target.value} as Data,false)}/></div><div className="sm:col-span-2"><Label>{kind === "invoice" ? "Bill to" : "Prepared for"}</Label><Input disabled={locked} value={kind === "invoice" ? (data as InvoiceData).billTo : (data as QuotationData).clientName} onChange={e=>commit(kind === "invoice" ? {...data,billTo:e.target.value} as Data : {...data,clientName:e.target.value} as Data,e.target.value.trim().length>0)}/></div></CardContent></Card>
  <Card><CardHeader className="flex-row justify-between"><CardTitle>Line items</CardTitle>{!locked&&<Button variant="outline" size="sm" onClick={()=>commit({...data,items:[...data.items,kind === "invoice"?{description:"",quantity:1,rate:0,amount:0}:{description:"",quantity:1,unitPrice:0,total:0}]} as Data,false)}><Plus className="h-4 w-4 mr-1"/>Add item</Button>}</CardHeader><CardContent className="space-y-3">{data.items.map((item,index)=><div key={index} className="grid sm:grid-cols-[1fr_100px_140px_auto] gap-3 rounded-lg border p-3"><div><Label>Description</Label><Input disabled={locked} value={item.description} onChange={e=>itemChanged(index,"description",e.target.value)}/></div><div><Label>Quantity</Label><Input disabled={locked} type="number" min="0" step="any" value={item.quantity} onChange={e=>itemChanged(index,"quantity",e.target.value)}/></div><div><Label>Rate</Label><Input disabled={locked} type="number" min="0" step="0.01" value={"rate" in item?item.rate:item.unitPrice} onChange={e=>itemChanged(index,"rate",e.target.value)}/></div>{!locked&&<Button aria-label="Remove item" variant="ghost" size="icon" onClick={()=>commit({...data,items:data.items.filter((_,i)=>i!==index)} as Data,true)}><Trash2 className="h-4 w-4"/></Button>}</div>)}<div className="ml-auto max-w-xs space-y-1 text-sm"><p className="flex justify-between"><span>Subtotal</span><strong>{data.currency} {totals.subtotal.toFixed(2)}</strong></p><p className="flex justify-between"><span>Discount</span><span>{data.currency} {totals.discount.toFixed(2)}</span></p><p className="flex justify-between"><span>Tax</span><span>{data.currency} {totals.tax.toFixed(2)}</span></p><p className="flex justify-between border-t pt-2 text-lg"><span>Total</span><strong>{data.currency} {totals.total.toFixed(2)}</strong></p></div></CardContent></Card>
  <Card><CardHeader><CardTitle>Optional details</CardTitle></CardHeader><CardContent className="grid sm:grid-cols-2 gap-4"><div><Label>Notes</Label><Textarea disabled={locked} value={data.notes} onChange={e=>commit({...data,notes:e.target.value} as Data,false)}/></div><div><Label>{kind === "invoice" ? "Payment terms" : "Terms"}</Label><Textarea disabled={locked} value={kind === "invoice"?(data as InvoiceData).paymentTerms:(data as QuotationData).terms} onChange={e=>commit(kind === "invoice"?{...data,paymentTerms:e.target.value} as Data:{...data,terms:e.target.value} as Data,false)}/></div><div className="sm:col-span-2"><Label>Payment instructions</Label><Textarea disabled={locked} value={data.paymentInstructions} onChange={e=>commit({...data,paymentInstructions:e.target.value} as Data,false)}/></div></CardContent></Card>
  {document && <div className="flex flex-wrap gap-2">{kind === "quotation" && <Button onClick={()=>void convert()}>Convert to Invoice</Button>}{kind === "invoice" && document.status !== "paid" && <Button onClick={()=>setPaymentOpen(true)}>Record Payment</Button>}{kind === "invoice" && document.status === "paid" && <Button onClick={()=>void receipt()}>View Receipt</Button>}</div>}
  <Dialog open={preview} onOpenChange={setPreview}><DialogContent className="max-w-3xl max-h-[90vh] overflow-auto"><DialogHeader><DialogTitle>{name} preview</DialogTitle></DialogHeader><div className="space-y-4"><p><strong>{number}</strong> Â· {data.currency} {totals.total.toFixed(2)}</p><p>{kind === "invoice"?(data as InvoiceData).billTo:(data as QuotationData).clientName}</p>{items.map((item,i)=><div className="flex justify-between border-b py-2" key={i}><span>{item.description} Ã— {item.quantity}</span><span>{data.currency} {(item.quantity*item.rate).toFixed(2)}</span></div>)}</div></DialogContent></Dialog>
  <SendDocumentEmailDialog open={sendOpen} onOpenChange={setSendOpen} documentTitle={document?.documentNumber||`New ${name}`} documentType={name} onSend={send}/><MarkAsPaidDialog open={paymentOpen} onOpenChange={setPaymentOpen} document={document as any} onMarkAsPaid={payment=>void recordPayment(payment)}/></div></DashboardLayout>;
}
