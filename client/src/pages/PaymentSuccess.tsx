import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { loadPaymentStatus, PAYMENT_STATUS_COPY, type PaymentStatusKind } from '@/lib/paymentStatus';
export default function PaymentSuccess(){
 const[state,setState]=useState<PaymentStatusKind>('unavailable'),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0),[paidThrough,setPaidThrough]=useState<string>();
 useEffect(()=>{const controller=new AbortController();setLoading(true);setPaidThrough(undefined);
  async function load(){try{
   const result=await loadPaymentStatus(new URLSearchParams(window.location.search).get('paymentReference'),fetch,controller.signal);
   if(!controller.signal.aborted){setState(result.state);setPaidThrough(result.paidThrough);}
  }catch{if(!controller.signal.aborted)setState('unavailable');}finally{if(!controller.signal.aborted)setLoading(false);}}
  void load();return()=>controller.abort();
 },[attempt]);
 const copy=PAYMENT_STATUS_COPY[state];
 return <div className="min-h-screen flex flex-col"><Navbar/><main className="container mx-auto flex-1 px-4 py-12"><Card className="mx-auto max-w-xl"><CardContent className="space-y-5 p-6 sm:p-8">
 {loading?<div role="status"><Loader2 className="mb-4 h-6 w-6 animate-spin" aria-hidden="true"/><h1 className="text-2xl font-bold">Loading payment status</h1><p className="mt-3 text-muted-foreground">Checking your authenticated payment and subscription records.</p></div>:<div role={state==='unavailable'?'alert':'status'}>{state==='activated'&&<CheckCircle2 className="mb-4 h-8 w-8 text-green-700 dark:text-green-400" aria-hidden="true"/>}<h1 className="text-2xl font-bold">{copy.title}</h1><p className="mt-3 text-muted-foreground">{copy.text}</p>{paidThrough&&<p className="mt-3">Paid through {new Date(paidThrough).toLocaleString()}.</p>}</div>}
 <div className="flex flex-wrap gap-3"><Button asChild><Link href="/payment/pending">View payment history</Link></Button><Button asChild variant="outline"><Link href="/dashboard">Open workspace</Link></Button>{!loading&&state==='unavailable'&&<Button variant="outline" onClick={()=>setAttempt(a=>a+1)}>Retry</Button>}</div><p className="text-sm text-muted-foreground">Need help? <a className="underline" href="mailto:support@clientdocs.app">support@clientdocs.app</a></p>
 </CardContent></Card></main><Footer/></div>;
}
