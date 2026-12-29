import "dotenv/config";
import pg from "pg";
import nodemailer from "nodemailer";
import { access } from "node:fs/promises";
import path from "node:path";

const result: Record<string, unknown> = {
  environment: process.env.NODE_ENV || "development",
  frontendConfigured: Boolean(process.env.FRONTEND_URL),
  durableUploadConfigured: Boolean(process.env.PRIVATE_UPLOAD_DIR && process.env.PRIVATE_UPLOAD_DURABLE === "true"),
  backupDirectoryConfigured: Boolean(process.env.PRIVATE_UPLOAD_BACKUP_DIR),
};

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const database = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false });
await database.connect();
try {
  const query = await database.query(`select
    (select count(*)::int from accounts) accounts,
    (select count(*)::int from background_jobs) jobs,
    (select count(*)::int from background_jobs where status='pending') pending_jobs,
    (select count(*)::int from background_jobs where status='processing') processing_jobs,
    (select count(*)::int from background_jobs where status='failed') failed_jobs,
    (select count(*)::int from background_jobs where status='completed') completed_jobs,
    (select count(*)::int from document_request_items where storage_key is not null) stored_files,
    (select count(*)::int from document_request_items where storage_key is not null and storage_provider is null) files_missing_provider`);
  Object.assign(result, { databaseReachable: true, ...query.rows[0] });
} finally { await database.end(); }

const transport = nodemailer.createTransport({ host: process.env.EMAIL_HOST, port: Number(process.env.EMAIL_PORT || 465), secure: process.env.EMAIL_SECURE === "true", auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS } });
try { await transport.verify(); result.smtpConnection = true; } catch (error: any) { result.smtpConnection = false; result.smtpErrorClass = error?.code || error?.name || "Error"; }

if (process.env.PRIVATE_UPLOAD_DIR) {
  try { await access(path.resolve(process.env.PRIVATE_UPLOAD_DIR)); result.uploadDirectoryReachable = true; }
  catch { result.uploadDirectoryReachable = false; }
}

console.log(JSON.stringify(result, null, 2));
