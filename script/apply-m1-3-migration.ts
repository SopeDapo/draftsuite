import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query("BEGIN"); await client.query(readFileSync("migrations/0003_m1_3_client_document_requests.sql", "utf8")); await client.query("COMMIT");
  const tables = await client.query(`select table_name from information_schema.tables where table_schema='public' and table_name in ('document_requests','document_request_items') order by table_name`);
  console.log(JSON.stringify({ tables: tables.rows }, null, 2));
} catch (error) { await client.query("ROLLBACK"); throw error; } finally { await client.end(); }
