import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from '../server/db';
try {
 await pool.query(await readFile(new URL('../migrations/0007_electronic_signatures.sql',import.meta.url),'utf8'));
 console.log('Electronic signatures migration applied');
} finally { await pool.end(); }
