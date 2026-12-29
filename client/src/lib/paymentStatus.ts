export type PaymentStatusKind = 'instructions' | 'not-submitted' | 'pending' | 'activated' | 'rejected' | 'inactive' | 'unavailable';
export type PaymentRecord = { payment_reference: string; status: string; verification?: { activationDate?: string; expirationDate?: string } | null };
export type PaidSubscription = { tier: string; status: string; currentPeriodEnd?: string };
/** URL selects only the authenticated user's history; never proof of payment. */
export function paymentStatus(reference: string | null, history: PaymentRecord[], subscription: PaidSubscription, now = new Date()): PaymentStatusKind {
 if (!reference) return 'instructions';
 if (!/^[a-f0-9]{32}$/i.test(reference)) return 'unavailable';
 const p = history.find(p => p.payment_reference === reference);
 if (!p) return 'unavailable';
 if (p.status === 'initiated') return 'not-submitted';
 if (p.status === 'pending') return 'pending';
 if (p.status === 'rejected') return 'rejected';
 if (['expired','refunded','reversed'].includes(p.status)) return 'inactive';
 if (p.status !== 'approved') return 'unavailable';
 const start = Date.parse(p.verification?.activationDate || ''), end = Date.parse(p.verification?.expirationDate || ''), paidThrough = Date.parse(subscription.currentPeriodEnd || '');
 if (![start,end,paidThrough].every(Number.isFinite) || end <= start || start > now.getTime()) return 'unavailable';
 if (subscription.tier !== 'pro' || !['active','cancelled'].includes(subscription.status) || paidThrough <= now.getTime() || end <= now.getTime()) return 'inactive';
 return paidThrough >= end ? 'activated' : 'unavailable';
}
export const PAYMENT_STATUS_COPY: Record<PaymentStatusKind,{title:string;text:string}> = {
 instructions:{title:'Check your subscription payment',text:'Opening this page does not confirm payment. View payment history or start an approved checkout to see instructions.'},
 'not-submitted':{title:'Payment reference not submitted',text:'Payment instructions were created, but no transaction reference has been submitted. Follow the instructions and submit your reference before the request expires.'},
 pending:{title:'Payment under review',text:'Your reference was submitted. Actual receipt and payer association must be independently verified before Pro is activated.'},
 activated:{title:'Payment verified and Pro activated',text:'This payment was approved and its paid period is active. Renew manually to continue Pro access; there are no automatic subscription charges.'},
 rejected:{title:'Payment could not be approved',text:'Review the outcome in payment history. Contact support if a valid payment needs reconsideration.'},
 inactive:{title:'This paid period is inactive',text:'This payment does not establish a current active paid period. Existing records remain available under your account permissions. Review history before renewing.'},
 unavailable:{title:'Payment status unavailable',text:'We could not confirm this payment for your account. Check payment history or retry. This page has not activated a subscription.'},
};
export async function loadPaymentStatus(reference:string|null,fetcher:typeof fetch=fetch,signal?:AbortSignal){
 const responses=await Promise.all(['/api/payments/history','/api/payments/subscription'].map(url=>fetcher(url,{credentials:'include',signal})));
 if(responses.some(r=>!r.ok))throw Error('Payment status unavailable');
 const [history,subscription]=await Promise.all(responses.map(r=>r.json()));
 if(!Array.isArray(history)||!subscription||typeof subscription.tier!=='string')throw Error('Invalid payment status');
 const state=paymentStatus(reference,history,subscription);
 return {state,paidThrough:state==='activated'?subscription.currentPeriodEnd:undefined};
}
