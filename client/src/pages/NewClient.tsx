import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, UserPlus } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { WorkspacePageHeader } from "@/components/workspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useClients } from "@/hooks/useClients";
import { useToast } from "@/hooks/use-toast";

const emptyForm = { name: "", company: "", email: "", phone: "", address: "", notes: "" };

export default function NewClient() {
  const [, setLocation] = useLocation();
  const { createClient, loading, authLoading } = useClients();
  const { toast } = useToast();
  const [form, setForm] = useState(emptyForm);
  const field = (name: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((value) => ({ ...value, [name]: event.target.value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (authLoading || loading) return;
    if (!form.name.trim()) return toast({ title: "Client name is required", variant: "destructive" });
    const client = await createClient({ name: form.name.trim(), company: form.company.trim() || undefined, email: form.email.trim() || undefined, phone: form.phone.trim() || undefined, address: form.address.trim() || undefined, notes: form.notes.trim() || undefined });
    if (!client) return toast({ title: "Could not add client", description: "Check the details and try again.", variant: "destructive" });
    toast({ title: "Client added", description: `${client.name} is ready for requests and billing.` });
    setLocation(`/clients/${client.id}`);
  };
  return <DashboardLayout><div className="mx-auto max-w-3xl space-y-6"><Link href="/clients"><Button variant="ghost" className="-ml-3"><ArrowLeft className="mr-2 h-4 w-4"/>Back to clients</Button></Link><WorkspacePageHeader title="Add new client" description="Add the contact details you need for document requests and billing."/><Card><CardContent className="p-5 sm:p-8"><form onSubmit={submit} className="space-y-6"><div className="space-y-2"><Label htmlFor="client-name">Name <span className="text-destructive">*</span></Label><Input id="client-name" autoFocus autoComplete="name" placeholder="Client name" value={form.name} onChange={field("name")} required maxLength={200}/></div><div className="space-y-2"><Label htmlFor="client-company">Company</Label><Input id="client-company" autoComplete="organization" placeholder="Company name" value={form.company} onChange={field("company")} maxLength={200}/></div><div className="grid gap-6 sm:grid-cols-2"><div className="min-w-0 space-y-2"><Label htmlFor="client-email">Email</Label><Input id="client-email" type="email" inputMode="email" autoComplete="email" placeholder="client@example.com" value={form.email} onChange={field("email")}/></div><div className="min-w-0 space-y-2"><Label htmlFor="client-phone">Phone</Label><Input id="client-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 234 567 8900" value={form.phone} onChange={field("phone")}/></div></div><div className="space-y-2"><Label htmlFor="client-address">Address</Label><Textarea id="client-address" autoComplete="street-address" placeholder="Street address, city, state, postal code" value={form.address} onChange={field("address")} rows={3}/></div><div className="space-y-2"><Label htmlFor="client-notes">Notes</Label><Textarea id="client-notes" placeholder="Optional notes about this client" value={form.notes} onChange={field("notes")} rows={4}/></div><div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end"><Link href="/clients"><Button type="button" variant="outline" className="w-full sm:w-auto">Cancel</Button></Link><Button type="submit" disabled={loading || authLoading} className="w-full sm:w-auto"><UserPlus className="mr-2 h-4 w-4"/>{loading?"Adding client…":"Add client"}</Button></div></form></CardContent></Card></div></DashboardLayout>;
}
