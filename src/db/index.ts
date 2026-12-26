import path from "node:path";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";

export type Database = PgliteDatabase<typeof schema> & { $client?: unknown };

declare global {
  // eslint-disable-next-line no-var
  var __elkhairDb: Promise<Database> | undefined;
  // eslint-disable-next-line no-var
  var __elkhairPglite: PGlite | undefined;
  // eslint-disable-next-line no-var
  var __elkhairPool: Pool | undefined;
}

function migrationsFolder() {
  return path.join(process.cwd(), "drizzle");
}

async function createDb(): Promise<Database> {
  const folder = migrationsFolder();
  const url = process.env.DATABASE_URL;

  if (url) {
    const needsSsl = /sslmode=require/.test(url);
    const pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    globalThis.__elkhairPool = pool;
    const db = drizzlePg(pool, { schema });
    if (fs.existsSync(folder)) {
      await migratePg(db, { migrationsFolder: folder });
    }
    return db as unknown as Database;
  }

  const dataDir = process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  globalThis.__elkhairPglite = client;
  const db = drizzlePglite(client, { schema });
  if (fs.existsSync(folder)) {
    await migratePglite(db, { migrationsFolder: folder });
  }
  return db as unknown as Database;
}

/**
 * Returns a singleton Drizzle client. Uses PostgreSQL when DATABASE_URL is set,
 * otherwise the embedded PGlite engine persisted in ./.data/pglite.
 */
export function getDb(): Promise<Database> {
  if (!globalThis.__elkhairDb) {
    globalThis.__elkhairDb = createDb().catch((err) => {
      globalThis.__elkhairDb = undefined;
      throw err;
    });
  }
  return globalThis.__elkhairDb;
}

export async function closeDb() {
  if (globalThis.__elkhairPglite) {
    await globalThis.__elkhairPglite.close();
    globalThis.__elkhairPglite = undefined;
  }
  if (globalThis.__elkhairPool) {
    await globalThis.__elkhairPool.end();
    globalThis.__elkhairPool = undefined;
  }
  globalThis.__elkhairDb = undefined;
}

export * as schema from "./schema";
