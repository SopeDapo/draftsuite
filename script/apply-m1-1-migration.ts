import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();

try {
  await client.query("BEGIN");
  await client.query(readFileSync("migrations/0001_m1_1_persistent_documents.sql", "utf8"));
  await client.query("COMMIT");

  const tables = await client.query(
    `select table_name from information_schema.tables
     where table_schema = 'public' and table_name in ('business_profiles', 'session')
     order by table_name`,
  );
  const contentColumn = await client.query(
    `select column_name, data_type from information_schema.columns
     where table_schema = 'public' and table_name = 'tracked_documents' and column_name = 'content'`,
  );
  console.log(JSON.stringify({ tables: tables.rows, trackedDocumentsContent: contentColumn.rows }, null, 2));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
