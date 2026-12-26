// Regenerates src/db/demo-data.tar.gz: a pre-migrated, pre-seeded PGlite snapshot that
// the serverless in-memory fallback loads directly (fast cold start, skips initdb/seed).
import fs from "node:fs";
import path from "node:path";

process.env.PGLITE_DATA_DIR = "memory://";
process.env.AUTO_SEED = "true";
delete process.env.DATABASE_URL;

async function main() {
  const { getDb, closeDb } = await import("../src/db");
  await getDb();
  const pg = (globalThis as { __elkhairPglite?: { dumpDataDir: (c: "gzip") => Promise<Blob> } }).__elkhairPglite;
  if (!pg) throw new Error("Instance PGlite en mémoire introuvable");
  const dump = await pg.dumpDataDir("gzip");
  const buf = Buffer.from(await dump.arrayBuffer());
  const out = path.join(process.cwd(), "src", "db", "demo-data.tar.gz");
  fs.writeFileSync(out, buf);
  console.log(`✔ Snapshot démo écrit : src/db/demo-data.tar.gz (${(buf.length / 1024 / 1024).toFixed(2)} Mo)`);
  await closeDb();
}

main().catch((err) => {
  console.error("✖ Snapshot échoué :", err);
  process.exit(1);
});
