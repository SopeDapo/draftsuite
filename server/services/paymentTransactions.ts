import type { PoolClient } from 'pg';

export async function beginPaymentTransaction(c: Pick<PoolClient, 'query'>) {
  await c.query('BEGIN');
  await c.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='75s'; SET LOCAL idle_in_transaction_session_timeout='90s'");
}

// All payment/subscription mutations take the customer lock first. Ownership is immutable.
export async function lockPayment(c: Pick<PoolClient, 'query'>, id: string) {
  const initial = (await c.query('SELECT user_id FROM pending_payments WHERE id=$1', [id])).rows[0];
  if (!initial) throw new Error('Payment not found');
  const user = (await c.query('SELECT * FROM users WHERE id=$1 FOR UPDATE', [initial.user_id])).rows[0];
  const payment = (await c.query('SELECT * FROM pending_payments WHERE id=$1 FOR UPDATE', [id])).rows[0];
  if (!user || !payment || payment.user_id !== initial.user_id) throw new Error('Payment ownership changed');
  return { user, payment };
}
