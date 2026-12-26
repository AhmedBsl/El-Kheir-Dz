import { config } from "dotenv";

config({ path: ".env.local" });
config();

async function main() {
  process.env.AUTO_SEED = "false";
  const { getDb, closeDb } = await import("../src/db");
  await getDb();
  console.log("✔ Base de données migrée (dossier ./drizzle).");
  await closeDb();
}

main().catch((err) => {
  console.error("✖ Migration échouée :", err);
  process.exit(1);
});
