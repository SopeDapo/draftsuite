import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false });
await client.connect();
try {
  await client.query(readFileSync("migrations/0005_m1_3_2_acceptance_closure.sql", "utf8").replace(String.fromCharCode(0xfeff), ""));
  const result = await client.query(`select
    count(*) filter (where dr.user_id <> a.owner_user_id)::int as divergent_requests,
    count(*) filter (where dr.delivery_version < 0)::int as invalid_delivery_versions
    from document_requests dr join accounts a on a.id = dr.account_id`);
  console.log(JSON.stringify(result.rows[0], null, 2));
} finally { await client.end(); }
