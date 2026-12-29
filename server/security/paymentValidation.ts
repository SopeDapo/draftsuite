export interface PaymentIntentExpectation { userId: string; plan: string; amount: number; paymentReference: string; transactionReference: string; status: string }
export interface VerifiedPayment { userId: string; plan: string; amount: number; currency: string; paymentReference: string; transactionReference: string; status: string }

export function paymentMatches(intent: PaymentIntentExpectation, payment: VerifiedPayment, currency: string): boolean {
  return payment.status === 'PAID' && payment.userId === intent.userId && payment.plan === intent.plan && payment.amount >= intent.amount && payment.currency === currency && payment.paymentReference === intent.paymentReference && payment.transactionReference === intent.transactionReference;
}

export function shouldActivatePayment(status: string): boolean { return status === 'pending'; }
