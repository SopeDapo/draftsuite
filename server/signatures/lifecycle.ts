import { pool } from '../db';
export async function signingFiles(accountId?:string) {
 const {rows}=await pool.query(`SELECT s.provider,s.storage_key AS key FROM esign_sources s JOIN esign_requests r ON r.id=s.request_id WHERE ($1::varchar IS NULL OR r.account_id=$1)
 UNION ALL SELECT s.provider,s.storage_key FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id WHERE ($1::varchar IS NULL OR r.account_id=$1)
 UNION ALL SELECT s.certificate_provider,s.certificate_key FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id WHERE ($1::varchar IS NULL OR r.account_id=$1)`,[accountId||null]);return rows as {provider:string;key:string}[];
}
export async function signingExport(accountId:string) {
 const requests=(await pool.query('SELECT * FROM esign_requests WHERE account_id=$1',[accountId])).rows,ids=requests.map(r=>r.id);
 const recipients=(await pool.query('SELECT id,request_id,name,email,is_sender,status,viewed_at,consented_at,completed_at FROM esign_recipients WHERE request_id=ANY($1::varchar[])',[ids])).rows;
 const events=(await pool.query('SELECT * FROM esign_events WHERE request_id=ANY($1::varchar[]) ORDER BY id',[ids])).rows;
 const completed=(await pool.query('SELECT request_id,source_hash,final_hash,finalized_at FROM esign_completed WHERE request_id=ANY($1::varchar[])',[ids])).rows;
 return {requests,recipients,events,completed};
}
