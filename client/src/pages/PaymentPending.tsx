import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
export default function PaymentPending(){
 const[attempt,setAttempt]=useState(0);
 const [payments,setPayments]=useState<any[]>([]),[subscription,setSubscription]=useState<any>(null),[error,setError]=useState(''),[notices,setNotices]=useState(true),[loaded,setLoaded]=useState(false),[saving,setSaving]=useState(false);
 useEffect(()=>{let active=true;async function load(){try{
  const responses=await Promise.all(['/api/payments/history','/api/payments/subscription','/api/payments/notification-preferences'].map(url=>fetch(url,{credentials:'include'})));
  if(responses.some(r=>r.status===401))throw new Error('Sign in to view payment status.');
  if(responses.some(r=>!r.ok))throw new Error('Payment status is unavailable. Please retry.');
  const [history,sub,prefs]=await Promise.all(responses.map(r=>r.json()));
  if(active){setPayments(history);setSubscription(sub);setNotices(prefs.enabled);setLoaded(true);setError('');}
 }catch(e){if(active){setError((e as Error).message||'Payment status is unavailable.');setLoaded(false);setSubscription(null);setPayments([]);}}}
 void load();const timer=setInterval(()=>void load(),15000);return()=>{active=false;clearInterval(timer);};},[attempt]);
 async function changeNotices(enabled:boolean){setSaving(true);try{const r=await fetch('/api/payments/notification-preferences',{method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled})});if(!r.ok)throw new Error('Could not save notification preference.');setNotices(enabled);}catch(e){setError((e as Error).message);}finally{setSaving(false);}}
 return <div className="min-h-screen flex flex-col"><Navbar/><main className="container max-w-3xl mx-auto px-4 py-12 flex-1"><h1 className="text-3xl font-bold mb-4">Subscription and payment status</h1>
 <p className="mb-4">Payments require independent verification and manual review. A submitted reference does not activate Pro. Manual subscriptions have no automatic recurring charges.</p>
 {error&&<div role="alert" className="mb-4 space-y-3 rounded-lg border p-4"><p>{error}</p><Button variant="outline" onClick={()=>setAttempt(a=>a+1)}>Retry</Button></div>}{!loaded&&!error&&<p role="status">Loading payment history...</p>}
 {subscription&&<p className="border rounded p-4 mb-6">Plan: {subscription.tier} | Status: {subscription.status}{subscription.currentPeriodEnd&&<> | Paid period ends: {new Date(subscription.currentPeriodEnd).toLocaleString()}</>}</p>}
 {loaded&&<label className="flex gap-2 items-start mb-6"><input type="checkbox" checked={notices} disabled={saving} onChange={e=>void changeNotices(e.target.checked)}/>Email me subscription expiration and manual-renewal reminders</label>}
 <div aria-live="polite" className="space-y-4">{loaded&&!payments.length&&<p>No subscription payments yet.</p>}{payments.map(p=><article key={p.id} className="border rounded p-4 break-words"><h2 className="font-semibold">Pro {p.plan} | {p.amount} {p.method==='usdt'?'USDT':'USD'} | {p.method||'Legacy payment'}</h2><p>Status: {p.status==='pending'?'Pending review':p.status}</p><p>Reference: {p.payment_reference}</p><p>Transaction: {p.transaction_hash||'Not submitted'}</p><p>Requested: {new Date(p.created_at).toLocaleString()}</p>{p.rejection_reason&&<p>Reason: {p.rejection_reason}</p>}{p.verification?.expirationDate&&<p>Entitlement ends: {new Date(p.verification.expirationDate).toLocaleString()}</p>}<p className="mt-3"><Link className="underline" href={'/payment/success?paymentReference='+encodeURIComponent(p.payment_reference)}>View payment outcome</Link></p></article>)}</div>
 <p className="mt-6"><Link href="/checkout" className="underline">Purchase or renew Pro</Link> | <Link href="/dashboard" className="underline">Return to workspace</Link></p></main><Footer/></div>;
}
