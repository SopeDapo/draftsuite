import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const client = new pg.Client({ connectionString, ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false });
await client.connect();
try {
  await client.query(readFileSync("migrations/0004_m1_3_1_workflow_ownership.sql", "utf8").replace(String.fromCharCode(0xfeff), ""));
  const result = await client.query(`select
    (select count(*)::int from accounts) as accounts,
    (select count(*)::int from clients where account_id is null) as clients_without_account,
    (select count(*)::int from tracked_documents where account_id is null) as documents_without_account,
    to_regclass('public.background_jobs') is not null as background_jobs,
    to_regclass('public.business_events') is not null as business_events`);
  console.log(JSON.stringify(result.rows[0], null, 2));
} finally { await client.end(); }


