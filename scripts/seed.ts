import { config } from "dotenv";

config({ path: ".env.local" });
config();

import fs from "node:fs";
import path from "node:path";
import webpush from "web-push";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function ensureEnvFile() {
  const envPath = path.join(process.cwd(), ".env.local");
  let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const additions: string[] = [];
  const defaults: [string, string][] = [
    ["APP_URL", "http://localhost:3000"],
    ["NEXT_PUBLIC_APP_URL", "http://localhost:3000"],
    ["STORAGE_DRIVER", "local"],
    ["VAPID_SUBJECT", "mailto:contact@elkhair-dz.app"],
  ];
  for (const [k, v] of defaults) {
    if (!new RegExp(`^${k}=`, "m").test(content)) additions.push(`${k}=${v}`);
  }
  if (!/^VAPID_PUBLIC_KEY=/m.test(content) && !process.env.VAPID_PUBLIC_KEY) {
    const keys = webpush.generateVAPIDKeys();
    additions.push(`VAPID_PUBLIC_KEY=${keys.publicKey}`, `VAPID_PRIVATE_KEY=${keys.privateKey}`);
  }
  if (additions.length > 0) {
    fs.writeFileSync(envPath, `${content}${content && !content.endsWith("\n") ? "\n" : ""}${additions.join("\n")}\n`);
    console.log(`• .env.local mis à jour (${additions.map((a) => a.split("=")[0]).join(", ")})`);
  }
}

// ───────────────────────────── Seed documents (SVG) ─────────────────────────────

function writeSeedAsset(name: string, content: string) {
  const dir = path.join(process.cwd(), "public", "seed");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) fs.writeFileSync(file, content, "utf8");
}

function svgDoc(opts: { title: string; titleAr: string; lines: string[]; accent: string; stamp: string; ref: string }) {
  const rows = opts.lines
    .map(
      (l, i) =>
        `<text x="70" y="${320 + i * 56}" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#1e293b">${esc(l)}</text>`,
    )
    .join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
  <rect width="900" height="1200" fill="#f1f5f9"/>
  <rect x="28" y="28" width="844" height="1144" rx="26" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
  <path d="M28 54a26 26 0 0 1 26-26h792a26 26 0 0 1 26 26v108H28z" fill="${opts.accent}"/>
  <text x="70" y="106" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="bold" fill="#ffffff">${esc(opts.title)}</text>
  <text x="830" y="106" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#ffffff">${esc(opts.titleAr)}</text>
  <text x="70" y="206" font-family="Arial, Helvetica, sans-serif" font-size="18" fill="#64748b">Réf. ${esc(opts.ref)} · El-Khair DZ — Document de démonstration</text>
  <line x1="70" y1="232" x2="830" y2="232" stroke="#e2e8f0" stroke-width="2"/>
  ${rows}
  <g transform="translate(640 880) rotate(-14)">
    <circle r="96" fill="none" stroke="${opts.accent}" stroke-width="6" opacity="0.85"/>
    <circle r="80" fill="none" stroke="${opts.accent}" stroke-width="2" opacity="0.85"/>
    <text text-anchor="middle" y="-4" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="bold" fill="${opts.accent}" opacity="0.9">${esc(opts.stamp)}</text>
    <text text-anchor="middle" y="26" font-family="Arial, Helvetica, sans-serif" font-size="15" fill="${opts.accent}" opacity="0.9">EL-KHAIR DZ</text>
  </g>
  <text x="70" y="1126" font-family="Arial, Helvetica, sans-serif" font-size="15" fill="#94a3b8">Copie de démonstration générée pour la base d'exemple — ne constitue pas un document médical réel.</text>
</svg>`;
}

function writeSeedDocs() {
  writeSeedAsset(
    "ordonnance.svg",
    svgDoc({
      title: "Ordonnance médicale",
      titleAr: "وصفة طبية",
      accent: "#0f766e",
      stamp: "VÉRIFIÉ",
      ref: "ORD-DEMO-104",
      lines: [
        "Patient : dossier vérifié par la plateforme El-Khair DZ",
        "Service : spécialité hospitalière — établissement public",
        "Traitement : protocole spécialisé prescrit par le médecin",
        "Durée : renouvelable selon l'évolution clinique",
        "Médecin : Dr. K. Benali — Praticien hospitalier",
      ],
    }),
  );
  writeSeedAsset(
    "devis-hospitalier.svg",
    svgDoc({
      title: "Devis hospitalier",
      titleAr: "تقدير مصاريف المستشفى",
      accent: "#1d4ed8",
      stamp: "CONFORME",
      ref: "DEV-DEMO-217",
      lines: [
        "Établissement : hôpital public — Algérie",
        "Prestation : intervention + séjour hospitalier",
        "Durée d'hospitalisation : 7 à 10 jours",
        "Montant : voir objectif vérifié du dossier",
        "Validité du devis : 30 jours à compter de l'émission",
      ],
    }),
  );
  writeSeedAsset(
    "bilan-medical.svg",
    svgDoc({
      title: "Bilan médical",
      titleAr: "تقرير طبي",
      accent: "#6d28d9",
      stamp: "VÉRIFIÉ",
      ref: "BIL-DEMO-088",
      lines: [
        "Service : médecine interne / pédiatrie",
        "Examens : analyses biologiques et imagerie",
        "Conclusion : prise en charge prioritaire indiquée",
        "Suivi : consultation spécialisée programmée",
      ],
    }),
  );
  writeSeedAsset(
    "recu-baridimob.svg",
    svgDoc({
      title: "Reçu BaridiMob",
      titleAr: "وصل بريدي موب",
      accent: "#0e7490",
      stamp: "DÉMO",
      ref: "BM-DEMO-00417",
      lines: [
        "Opération : virement de don",
        "Bénéficiaire : El-Khair DZ — منصة الخير",
        "RIP : 007 99999 00123456789 12",
        "Montant : voir dossier de paiement",
        "Statut : en attente de vérification",
      ],
    }),
  );
  writeSeedAsset(
    "recu-ccp.svg",
    svgDoc({
      title: "Reçu de virement CCP",
      titleAr: "وصل تحويل بريدي",
      accent: "#b45309",
      stamp: "DÉMO",
      ref: "CCP-DEMO-00221",
      lines: [
        "Compte CCP : 0012345678 clé 42",
        "Titulaire : El-Khair DZ — منصة الخير",
        "Opération : versement au titre du don",
        "Statut : en attente de vérification",
      ],
    }),
  );
}

// ───────────────────────────── Main ─────────────────────────────

async function main() {
  ensureEnvFile();
  writeSeedDocs();
  process.env.AUTO_SEED = "false";

  const { closeDb, getDb } = await import("../src/db");
  const { seedDatabase } = await import("../src/db/seed-core");
  const db = await getDb();
  await seedDatabase(db, { log: true });
  await closeDb();
}

main().catch(async (err) => {
  console.error("✖ Seed échoué :", err);
  try {
    const { closeDb } = await import("../src/db");
    await closeDb();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
