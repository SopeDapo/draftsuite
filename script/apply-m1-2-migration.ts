import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query(readFileSync("migrations/0002_m1_2_billing_foundation.sql", "utf8"));
  await client.query("COMMIT");
  const columns = await client.query(`select column_name from information_schema.columns where table_schema='public' and table_name='tracked_documents' and column_name in ('document_number','source_document_id','finalized_at') order by column_name`);
  const counters = await client.query(`select table_name from information_schema.tables where table_schema='public' and table_name='billing_number_counters'`);
  console.log(JSON.stringify({ trackedDocumentColumns: columns.rows, counterTable: counters.rows }, null, 2));
} catch (error) { await client.query("ROLLBACK"); throw error; } finally { await client.end(); }
