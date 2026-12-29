import { createHash, randomBytes } from 'node:crypto';
import type { Pool } from 'pg';

export function resetTokenDigest(token: string) {
  return 'sha256:' + createHash('sha256').update(token).digest('hex');
}
export function newPasswordReset(now = new Date()) {
  const token = randomBytes(32).toString('hex');
  return { token, digest: resetTokenDigest(token), expiresAt: new Date(now.getTime() + 3600_000) };
}
export type SessionIdentity = { id: string; version: number };
export function sessionIdentity(user: { id: string; authVersion?: number }): SessionIdentity {
  return { id: user.id, version: user.authVersion ?? 0 };
}
export function readSessionIdentity(value: unknown): SessionIdentity | null {
  if (typeof value === 'string' && value) return { id: value, version: 0 }; // Existing sessions, until reset.
  if (value && typeof value === 'object') {
    const v = value as Partial<SessionIdentity>;
    if (typeof v.id === 'string' && v.id && Number.isSafeInteger(v.version) && v.version! >= 0) return v as SessionIdentity;
  }
  return null;
}

/** Atomic compare/consume: two simultaneous resets cannot both succeed. */
export async function consumePasswordReset(database: Pool, token: string, passwordHash: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`UPDATE users SET password=$1,reset_password_token=NULL,
      reset_password_expires=NULL,auth_version=auth_version+1,updated_at=now()
      WHERE reset_password_token=$2 AND reset_password_expires>(now() AT TIME ZONE 'UTC') RETURNING id`, [passwordHash, resetTokenDigest(token)]);
    if (!result.rowCount) { await client.query('ROLLBACK'); return false; }
    // Version checking also rejects a stale session that is saved after this deletion.
    await client.query(`DELETE FROM session WHERE sess->'passport'->>'user'=$1 OR sess->'passport'->'user'->>'id'=$1`, [result.rows[0].id]);
    await client.query('COMMIT');
    return true;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
