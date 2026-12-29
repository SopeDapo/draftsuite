import "dotenv/config";
import { isNotNull } from "drizzle-orm";
import { documentRequestItems } from "@shared/schema";
import { db, pool } from "../server/db";
import { privateFileStorage, reconcileOrphanFiles } from "../server/documentRequests/fileStorage";

import { signingFiles } from "../server/signatures/lifecycle";

const apply = process.argv.includes("--apply");
const signingLock = await pool.connect();
await signingLock.query("SELECT pg_advisory_lock(741235910)");
try {
  const rows = await db.select({ key: documentRequestItems.storageKey }).from(documentRequestItems).where(isNotNull(documentRequestItems.storageKey));
  const orphaned = await reconcileOrphanFiles(privateFileStorage, new Set([...rows.flatMap((row) => row.key ? [row.key] : []), ...(await signingFiles()).filter(row => row.provider === privateFileStorage.provider).map(row => row.key)]), !apply);
  console.log(JSON.stringify({ provider: privateFileStorage.provider, mode: apply ? "deleted" : "dry-run", orphaned }, null, 2));
} finally { await signingLock.query("SELECT pg_advisory_unlock(741235910)"); signingLock.release(); await pool.end(); }
