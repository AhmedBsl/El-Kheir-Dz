// Regenerates src/db/embedded-migrations.ts from drizzle/*.sql (fallback used when the
// drizzle/ folder is not shipped with the serverless function bundle).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = process.cwd();
const journal = JSON.parse(fs.readFileSync(path.join(root, "drizzle", "meta", "_journal.json"), "utf8"));
const entries = journal.entries.map((e) => {
  const text = fs.readFileSync(path.join(root, "drizzle", `${e.tag}.sql`), "utf8");
  return { hash: crypto.createHash("sha256").update(text).digest("hex"), when: e.when, sql: text };
});
const out = `// Generated from drizzle/*.sql by scripts/embed-migrations.mjs — keep in sync when adding migrations.\nexport const EMBEDDED_MIGRATIONS: { hash: string; when: number; sql: string }[] = ${JSON.stringify(entries, null, 2)};\n`;
fs.writeFileSync(path.join(root, "src", "db", "embedded-migrations.ts"), out);
console.log(`✔ ${entries.length} migration(s) embarquée(s) dans src/db/embedded-migrations.ts`);
