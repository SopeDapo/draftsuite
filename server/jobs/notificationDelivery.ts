import { pool } from '../db';

/** SMTP cannot offer exactly-once delivery. Uncertain acceptance requires operator review, never blind resend. */
export async function deliverOnce(key: string, send: () => Promise<void>, database = pool) {
  const claimed = await database.query("INSERT INTO request_email_deliveries(idempotency_key,status) VALUES($1,'sending') ON CONFLICT DO NOTHING RETURNING idempotency_key", [key]);
  if (!claimed.rowCount) {
    const row = (await database.query('SELECT status FROM request_email_deliveries WHERE idempotency_key=$1', [key])).rows[0];
    if (row?.status === 'sent') return;
    throw new Error('Notification acceptance uncertain; operator review required');
  }
  try {
    await send();
    await database.query("UPDATE request_email_deliveries SET status='sent',updated_at=now() WHERE idempotency_key=$1", [key]);
  } catch (error: any) {
    if (Number.isInteger(error.responseCode) && error.responseCode >= 400 && error.responseCode <= 599) {
      await database.query('DELETE FROM request_email_deliveries WHERE idempotency_key=$1', [key]);
    } else {
      await database.query("UPDATE request_email_deliveries SET status='uncertain',updated_at=now() WHERE idempotency_key=$1", [key]);
    }
    throw new Error('Notification delivery failed; inspect acceptance evidence');
  }
}
