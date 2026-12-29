import { config } from 'dotenv';
import pg from 'pg';
import { databaseSsl, utcPgTypes } from './config/database';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";
import path from 'path';
import { fileURLToPath } from 'url';

const { Pool } = pg;
pg.defaults.parseInputDatesAsUTC=true;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Simple environment configuration for monorepo
// Production uses .env.production, everything else uses .env
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
const envPath = path.resolve(__dirname, '..', envFile);

config({ path: envPath });

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  // Additional PostgreSQL configuration for VPS
  ssl: databaseSsl(),
  types:utcPgTypes, options:"-c timezone=UTC",
  max: 20, // Reduced to prevent overwhelming remote server
  idleTimeoutMillis: 30000, // 30 seconds
  connectionTimeoutMillis: 30000, // Increased to 30 seconds for slow networks
  maxUses: 7500, // Recycle connections after 7500 uses
  allowExitOnIdle: false, // Keep pool alive to maintain connections
  // Keepalive settings for unstable connections
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

export const db = drizzle(pool, { schema });
