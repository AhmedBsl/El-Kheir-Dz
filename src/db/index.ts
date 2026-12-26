import path from "node:path";
import fs from "node:fs";
import { sql } from "drizzle-orm";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";
import { EMBEDDED_MIGRATIONS } from "./embedded-migrations";

export type Database = PgliteDatabase<typeof schema> & { $client?: unknown };

declare global {
  // eslint-disable-next-line no-var
  var __elkhairDb: Promise<Database> | undefined;
  // eslint-disable-next-line no-var
  var __elkhairPglite: PGlite | undefined;
  // eslint-disable-next-line no-var
  var __elkhairPool: Pool | undefined;
}

function findMigrationsFolder(): string | null {
  const candidates = [process.env.DRIZZLE_MIGRATIONS_DIR?.trim(), path.join(process.cwd(), "drizzle")];
  for (const dir of candidates) {
    if (!dir) continue;
    try {
      if (fs.existsSync(path.join(dir, "meta", "_journal.json"))) return dir;
    } catch {
      /* unreadable candidate — try next */
    }
  }
  return null;
}

// Resolves the first writable PGlite data directory (PGLITE_DATA_DIR override, then
// ./.data/pglite locally). Returns null on read-only filesystems (serverless), in which
// case an in-memory engine is used: fast, and persists for the lifetime of the instance.
function resolvePgliteDir(): string | null {
  const override = process.env.PGLITE_DATA_DIR?.trim();
  if (override === "memory://") return null;
  const candidates = [override, path.join(process.cwd(), ".data", "pglite")];
  for (const dir of candidates) {
    if (!dir) continue;
    try {
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    } catch {
      /* read-only filesystem (serverless) — try next */
    }
  }
  return null;
}

type ExecResult = { rows?: Record<string, unknown>[] } | Record<string, unknown>[];

function rowsOf(res: ExecResult): Record<string, unknown>[] {
  if (Array.isArray(res)) return res;
  return res.rows ?? [];
}

// Applies the bundled SQL migrations directly on the PGlite client (single batched exec per
// migration — ~50x faster than drizzle's per-statement extended protocol on PGlite, which
// matters for serverless cold starts). Also used when the drizzle/ folder is not shipped
// with the runtime bundle. Mirrors drizzle's bookkeeping table so a later run with the real
// folder (or an external DATABASE_URL) does not re-apply them.
async function migrateEmbedded(client: PGlite): Promise<void> {
  await client.exec(`CREATE SCHEMA IF NOT EXISTS "drizzle"`);
  await client.exec(
    `CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`,
  );
  const res = await client.query<{ created_at: string | number | null }>(
    `select created_at from "drizzle"."__drizzle_migrations" order by created_at desc limit 1`,
  );
  const last = res.rows[0]?.created_at;
  const lastWhen = last === null || last === undefined ? null : Number(last);

  for (const m of EMBEDDED_MIGRATIONS) {
    if (lastWhen !== null && lastWhen >= m.when) continue;
    const stmts = m.sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim().replace(/;+\s*$/, ""))
      .filter(Boolean);
    const batch = [
      "BEGIN",
      ...stmts,
      `INSERT INTO "drizzle"."__drizzle_migrations" ("hash", "created_at") VALUES ('${m.hash}', ${m.when})`,
      "COMMIT",
    ].join(";\n");
    await client.exec(batch);
  }
}

// Used for the PostgreSQL (node-postgres) driver when the drizzle/ folder is absent.
async function migrateEmbeddedPg(db: Database): Promise<void> {
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS "drizzle"`);
  await db.execute(
    sql.raw(
      `CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`,
    ),
  );
  const res = await db.execute(
    sql.raw(`select created_at from "drizzle"."__drizzle_migrations" order by created_at desc limit 1`),
  );
  const last = rowsOf(res as ExecResult)[0]?.created_at;
  const lastWhen = last === null || last === undefined ? null : Number(last);

  await db.transaction(async (tx) => {
    for (const m of EMBEDDED_MIGRATIONS) {
      if (lastWhen !== null && lastWhen >= m.when) continue;
      for (const stmt of m.sql.split("--> statement-breakpoint")) {
        if (!stmt.trim()) continue;
        await tx.execute(sql.raw(stmt));
      }
      await tx.execute(
        sql`insert into "drizzle"."__drizzle_migrations" ("hash", "created_at") values(${m.hash}, ${m.when})`,
      );
    }
  });
}

// Pre-seeded demo snapshot shipped with the repo (~4.7 MB gz). Loading it into the
// in-memory engine takes ~1s, versus ~4.5s for a full initdb + migrate + seed — which
// keeps serverless cold starts well under function timeouts. Regenerate with
// `npm run db:snapshot` after schema/seed changes (pending migrations still apply on top).
function findDemoSnapshot(): string | null {
  const candidates = [process.env.DEMO_DATA_FILE?.trim(), path.join(process.cwd(), "src", "db", "demo-data.tar.gz")];
  for (const file of candidates) {
    if (!file) continue;
    try {
      if (fs.existsSync(file)) return file;
    } catch {
      /* unreadable candidate — try next */
    }
  }
  return null;
}

async function createDb(): Promise<Database> {
  const folder = findMigrationsFolder();
  const url = process.env.DATABASE_URL?.trim();

  if (url) {
    const needsSsl = /sslmode=require/.test(url);
    const pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    globalThis.__elkhairPool = pool;
    const db = drizzlePg(pool, { schema });
    if (folder) {
      await migratePg(db, { migrationsFolder: folder });
    } else {
      await migrateEmbeddedPg(db as unknown as Database);
    }
    return db as unknown as Database;
  }

  const dataDir = resolvePgliteDir();
  let client: PGlite | null = null;
  if (dataDir) {
    client = new PGlite(dataDir);
  } else {
    const snapshot = findDemoSnapshot();
    if (snapshot) {
      try {
        const bytes = new Uint8Array(fs.readFileSync(snapshot));
        client = new PGlite({ loadDataDir: new Blob([bytes]) });
      } catch (err) {
        console.error("[db] snapshot démo illisible — initialisation complète :", err);
      }
    }
    if (!client) client = new PGlite();
  }
  globalThis.__elkhairPglite = client;
  const db = drizzlePglite(client, { schema });
  // In-memory (serverless) and folder-less bundles use the fast batched migration path.
  if (dataDir && folder) {
    await migratePglite(db, { migrationsFolder: folder });
  } else {
    await migrateEmbedded(client);
  }
  return db as unknown as Database;
}

async function hasUsers(db: Database): Promise<boolean> {
  const res = await db.execute(sql`select 1 as ok from "users" limit 1`);
  return rowsOf(res as ExecResult).length > 0;
}

async function autoSeed(db: Database): Promise<void> {
  if (process.env.AUTO_SEED === "false") return;
  try {
    if (await hasUsers(db)) return;
    console.log("[db] Base vide détectée — chargement des données de démonstration…");
    const { seedDatabase } = await import("./seed-core");
    await seedDatabase(db, { log: true });
  } catch (err) {
    console.error("[db] auto-seed échoué :", err);
  }
}

async function prepareDb(): Promise<Database> {
  const db = await createDb();
  // Publish the ready client before seeding: helpers used by the seed (pool distribution,
  // notifications, push) call getDb() and must receive the resolved instance, not the
  // pending promise.
  globalThis.__elkhairDb = Promise.resolve(db);
  await autoSeed(db);
  return db;
}

/**
 * Returns a singleton Drizzle client. Uses PostgreSQL when DATABASE_URL is set,
 * otherwise the embedded PGlite engine (persisted in ./.data/pglite locally, or in
 * the OS temp dir / memory on read-only serverless filesystems). Schema migrations
 * and the demo seed run automatically when needed.
 */
export function getDb(): Promise<Database> {
  if (!globalThis.__elkhairDb) {
    const pending = prepareDb().catch((err) => {
      if (globalThis.__elkhairDb === pending) globalThis.__elkhairDb = undefined;
      throw err;
    });
    globalThis.__elkhairDb = pending;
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
