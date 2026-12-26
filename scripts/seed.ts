import { config } from "dotenv";

config({ path: ".env.local" });
config();

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import webpush from "web-push";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db";
import {
  caseMedia,
  caseUpdates,
  cases,
  messages,
  notifications,
  payments,
  payouts,
  savedCases,
  users,
  type CostItem,
} from "../src/db/schema";
import { DEMO_ACCOUNTS } from "../src/lib/catalog";
import type { CaseStatus, MediaKind, PaymentMethod, PaymentMode, PaymentStatus, Specialty, Urgency } from "../src/lib/catalog";
import { runPoolDistribution } from "../src/lib/fund";

// ───────────────────────────── Helpers ─────────────────────────────

const now = new Date();
const dAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const YEAR = now.getFullYear();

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

// ───────────────────────────── Seed data ─────────────────────────────

type UserSeed = {
  key: string;
  role: "DONOR" | "PATIENT" | "ADMIN";
  fullName: string;
  email: string;
  password: string;
  wilayaCode: number;
  phone: string;
  organization?: string;
  preferredLang?: string;
};

const USERS: UserSeed[] = [
  { key: "admin", role: "ADMIN", fullName: "Équipe El-Khair DZ", email: DEMO_ACCOUNTS.admin.email, password: DEMO_ACCOUNTS.admin.password, wilayaCode: 16, phone: "+213550000001", organization: "El-Khair DZ — منصة الخير", preferredLang: "ar" },
  { key: "amine", role: "DONOR", fullName: "Amine Belkacem", email: DEMO_ACCOUNTS.donor.email, password: DEMO_ACCOUNTS.donor.password, wilayaCode: 16, phone: "+213550123456" },
  { key: "yasmine", role: "DONOR", fullName: "Yasmine Haddad", email: "yasmine.haddad@elkhair-dz.app", password: "Donor@2026", wilayaCode: 31, phone: "+213661234567" },
  { key: "karim", role: "DONOR", fullName: "Karim Bensalem", email: "karim.bensalem@elkhair-dz.app", password: "Donor@2026", wilayaCode: 25, phone: "+213771234567" },
  { key: "samira", role: "DONOR", fullName: "Samira Loucif", email: "samira.loucif@elkhair-dz.app", password: "Donor@2026", wilayaCode: 19, phone: "+213551112233" },
  { key: "mansouri", role: "PATIENT", fullName: "Famille Mansouri", email: DEMO_ACCOUNTS.patient.email, password: DEMO_ACCOUNTS.patient.password, wilayaCode: 16, phone: "+213552223344" },
  { key: "khelifi", role: "PATIENT", fullName: "Famille Khelifi", email: "famille.khelifi@elkhair-dz.app", password: "Patient@2026", wilayaCode: 31, phone: "+213554000001" },
  { key: "belaid", role: "PATIENT", fullName: "Famille Belaid", email: "famille.belaid@elkhair-dz.app", password: "Patient@2026", wilayaCode: 25, phone: "+213554137911" },
  { key: "benali", role: "PATIENT", fullName: "Famille Benali", email: "famille.benali@elkhair-dz.app", password: "Patient@2026", wilayaCode: 19, phone: "+213554275822" },
  { key: "taleb", role: "PATIENT", fullName: "Famille Taleb", email: "famille.taleb@elkhair-dz.app", password: "Patient@2026", wilayaCode: 9, phone: "+213554413733" },
  { key: "saadi", role: "PATIENT", fullName: "Famille Saadi", email: "famille.saadi@elkhair-dz.app", password: "Patient@2026", wilayaCode: 15, phone: "+213554551644" },
  { key: "meziane", role: "PATIENT", fullName: "Famille Meziane", email: "famille.meziane@elkhair-dz.app", password: "Patient@2026", wilayaCode: 6, phone: "+213554689555" },
  { key: "zerrouki", role: "PATIENT", fullName: "Famille Zerrouki", email: "famille.zerrouki@elkhair-dz.app", password: "Patient@2026", wilayaCode: 5, phone: "+213554827466" },
  { key: "bensalem", role: "PATIENT", fullName: "Famille Bensalem", email: "famille.bensalem@elkhair-dz.app", password: "Patient@2026", wilayaCode: 23, phone: "+213554965377" },
  { key: "bouzid", role: "PATIENT", fullName: "Famille Bouzid", email: "famille.bouzid@elkhair-dz.app", password: "Patient@2026", wilayaCode: 13, phone: "+213555103288" },
  { key: "haddad", role: "PATIENT", fullName: "Famille Haddad", email: "famille.haddad@elkhair-dz.app", password: "Patient@2026", wilayaCode: 12, phone: "+213555241199" },
  { key: "ouldali", role: "PATIENT", fullName: "Famille Ould Ali", email: "famille.ouldali@elkhair-dz.app", password: "Patient@2026", wilayaCode: 29, phone: "+213555379011" },
  { key: "brahimi", role: "PATIENT", fullName: "Famille Brahimi", email: "famille.brahimi@elkhair-dz.app", password: "Patient@2026", wilayaCode: 35, phone: "+213555516922" },
  { key: "larbi", role: "PATIENT", fullName: "Famille Larbi", email: "famille.larbi@elkhair-dz.app", password: "Patient@2026", wilayaCode: 18, phone: "+213555654833" },
];

type MediaSeed = { kind: MediaKind; url: string; caption?: string; isCover?: boolean };
type MessageSeed = { donor?: string; anonymous?: boolean; body: string; days: number };
type UpdateSeed = { title: string; body: string; mediaUrl?: string; days: number };
type CaseSeed = {
  slug: string;
  owner: string;
  patientName: string;
  age: number;
  gender: "M" | "F";
  relation: string;
  wilayaCode: number;
  specialty: Specialty;
  hospital: string;
  summary: string;
  urgency: Urgency;
  targetAmount: number;
  verifiedTargetAmount: number | null;
  status: CaseStatus;
  adminEvaluation?: string;
  adminNote?: string;
  costItems: CostItem[];
  submittedAt: Date;
  activatedAt?: Date;
  completedAt?: Date;
  rejectedAt?: Date;
  media: MediaSeed[];
  messages?: MessageSeed[];
  updates?: UpdateSeed[];
};

const CREATED_AT = {
  a1: dAgo(6),
  a2: dAgo(14),
  a3: dAgo(11),
  a4: dAgo(9),
  a5: dAgo(20),
  a6: dAgo(17),
  a7: dAgo(2),
  a8: dAgo(24),
  s1: dAgo(60),
  p1: dAgo(2),
  p2: dAgo(1.1),
  p3: dAgo(0.12),
  c1: dAgo(5),
  r1: dAgo(12),
};

const CASE_SEEDS: CaseSeed[] = [
  // ── ACTIVE ──────────────────────────────────────────────
  {
    slug: "a1",
    owner: "mansouri",
    patientName: "Yacine Mansouri",
    age: 8,
    gender: "M",
    relation: "Fils",
    wilayaCode: 16,
    specialty: "PEDIATRICS",
    hospital: "CHU Mustapha Pacha — Alger",
    summary:
      "Yacine, 8 ans, souffre d'une malformation cardiaque congénitale (communication interventriculaire avec sténose pulmonaire) diagnostiquée au CHU Mustapha Pacha. Une chirurgie cardiaque correctrice est programmée en urgence sous 10 jours ; sans l'intervention, le risque d'insuffisance cardiaque est élevé. Le devis hospitalier couvre le bloc opératoire, la prothèse et 10 jours d'hospitalisation.",
    urgency: "URGENT_24H",
    targetAmount: 1_800_000,
    verifiedTargetAmount: 1_650_000,
    status: "ACTIVE",
    adminEvaluation:
      "Diagnostic confirmé par le Pr. F. Benali (CHU Mustapha Pacha) : communication interventriculaire avec sténose pulmonaire. Chirurgie correctrice urgente indiquée sous 10 jours. Devis hospitalier visé conforme à 1 650 000 DA : bloc opératoire, prothèse, 10 jours d'hospitalisation et bilans.",
    costItems: [
      { labelFr: "Bloc opératoire & équipe chirurgicale", labelAr: "قاعة العمليات والفريق الجراحي", amount: 750_000 },
      { labelFr: "Prothèse & matériel médical", labelAr: "الطرف الاصطناعي والمواد الطبية", amount: 420_000 },
      { labelFr: "Hospitalisation & réanimation (10 jours)", labelAr: "الإقامة والإنعاش (10 أيام)", amount: 300_000 },
      { labelFr: "Analyses, imagerie & médicaments", labelAr: "التحاليل والتصوير والأدوية", amount: 180_000 },
    ],
    submittedAt: CREATED_AT.a1,
    activatedAt: dAgo(4),
    media: [
      { kind: "PHOTO", url: "/seed/case-pediatrics.jpg", caption: "Yacine avant son admission — visage protégé", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Ordonnance du Pr. Benali — CHU Mustapha Pacha" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis chirurgical visé par l'administration" },
      { kind: "LAB", url: "/seed/bilan-medical.svg", caption: "Bilan pré-opératoire" },
    ],
    messages: [
      { donor: "amine", body: "Bon courage au petit Yacine, qu'Allah lui accorde une guérison rapide.", days: 3.5 },
      { anonymous: true, body: "نسأل الله الشفاء العاجل، كلنا معكم.", days: 3 },
      { donor: "yasmine", body: "Un enfant courageux, nous prions pour toute la famille.", days: 2.5 },
      { donor: "karim", body: "Bravo aux médecins et bon rétablissement à Yacine.", days: 1.2 },
    ],
    updates: [
      {
        title: "Bilan pré-opératoire terminé",
        body: "Yacine a passé son bilan sanguin et son échographie cardiaque ce matin au CHU Mustapha Pacha. Le professeur confirme la date de l'intervention.",
        days: 3,
      },
      {
        title: "Merci du fond du cœur",
        body: "Grâce à vos dons, plus de 60 % du coût de l'opération est couvert. La famille remercie tous les donateurs et prie pour vous.",
        days: 1,
      },
    ],
  },
  {
    slug: "a2",
    owner: "khelifi",
    patientName: "Nadia Khelifi",
    age: 45,
    gender: "F",
    relation: "Épouse",
    wilayaCode: 31,
    specialty: "ONCOLOGY",
    hospital: "EHU 1er Novembre — Oran",
    summary:
      "Nadia, 45 ans, maman de deux enfants, lutte contre un cancer du sein de stade II. Après la mastectomie, les oncologues de l'EHU d'Oran ont prescrit 6 cycles de chimiothérapie suivis d'une radiothérapie. Les frais couvrent les traitements, les examens de suivi et le transport médicalisé jusqu'au centre de soins.",
    urgency: "URGENT_24H",
    targetAmount: 2_400_000,
    verifiedTargetAmount: 2_400_000,
    status: "ACTIVE",
    adminEvaluation:
      "Cancer du sein stade II confirmé par l'EHU d'Oran. Protocole de chimiothérapie (6 cycles) puis radiothérapie validé par le comité d'oncologie. Coût revu à 2 400 000 DA sur devis officiel.",
    costItems: [
      { labelFr: "Chimiothérapie (6 cycles)", labelAr: "العلاج الكيميائي (6 جلسات)", amount: 1_100_000 },
      { labelFr: "Radiothérapie & mise en place", labelAr: "العلاج الإشعاعي والتجهيز", amount: 650_000 },
      { labelFr: "Examens, IRM & analyses", labelAr: "الفحوصات والتحاليل والرنين المغناطيسي", amount: 350_000 },
      { labelFr: "Médicaments & soins de soutien", labelAr: "الأدوية والعلاج الداعم", amount: 300_000 },
    ],
    submittedAt: CREATED_AT.a2,
    activatedAt: dAgo(12),
    media: [
      { kind: "PHOTO", url: "/seed/case-oncology.jpg", caption: "Nadia entourée de sa famille", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Protocole oncologique — EHU Oran" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis des traitements" },
      { kind: "LAB", url: "/seed/bilan-medical.svg", caption: "Bilan d'extension" },
    ],
    messages: [
      { donor: "yasmine", body: "Que Dieu vous accorde la guérison, courage Nadia.", days: 7 },
      { anonymous: true, body: "صدقة شفاء، اللهم اشفها وعافها.", days: 6 },
      { donor: "samira", body: "Une pensée pour tes enfants, accroche-toi.", days: 2.5 },
    ],
    updates: [
      {
        title: "Début de la chimiothérapie",
        body: "Nadia a commencé son premier cycle hier à l'EHU d'Oran. L'équipe médicale est confiante et le traitement se déroule dans de bonnes conditions.",
        days: 4,
      },
    ],
  },
  {
    slug: "a3",
    owner: "belaid",
    patientName: "Mohamed Cherif Belaid",
    age: 52,
    gender: "M",
    relation: "Chef de famille",
    wilayaCode: 25,
    specialty: "SURGERY",
    hospital: "CHU Ben Badis — Constantine",
    summary:
      "Victime d'un accident du travail, Mohamed Cherif présente une fracture complexe du bassin nécessitant une reconstruction chirurgicale par plaques. Immobilisé depuis 2 mois, il ne peut plus subvenir aux besoins de sa famille. Le devis du CHU Ben Badis couvre l'intervention, les implants et la rééducation.",
    urgency: "HIGH",
    targetAmount: 950_000,
    verifiedTargetAmount: 900_000,
    status: "ACTIVE",
    adminEvaluation:
      "Fracture complexe du bassin confirmée par le CHU Ben Badis (Constantine). Reconstruction chirurgicale avec plaques indiquée. Devis validé à 900 000 DA.",
    costItems: [
      { labelFr: "Chirurgie & implants", labelAr: "الجراحة والشرائح الطبية", amount: 600_000 },
      { labelFr: "Hospitalisation", labelAr: "الإقامة بالمستشفى", amount: 180_000 },
      { labelFr: "Rééducation fonctionnelle", labelAr: "إعادة التأهيل الوظيفي", amount: 120_000 },
    ],
    submittedAt: CREATED_AT.a3,
    activatedAt: dAgo(9),
    media: [
      { kind: "PHOTO", url: "/seed/case-surgery.jpg", caption: "Préparation avant l'intervention", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Compte rendu du chirurgien" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis opératoire" },
    ],
    messages: [
      { donor: "amine", body: "Un prompt rétablissement, courage à la famille.", days: 6 },
      { anonymous: true, body: "اللهم اشفه شفاءً عاجلاً.", days: 3 },
    ],
  },
  {
    slug: "a4",
    owner: "benali",
    patientName: "Lina Benali",
    age: 6,
    gender: "F",
    relation: "Fille",
    wilayaCode: 19,
    specialty: "PEDIATRICS",
    hospital: "EPH Sétif — Sétif",
    summary:
      "Lina, 6 ans, attend une intervention chirurgicale au niveau des voies urinaires pour corriger une malformation rénale congénitale responsable d'infections à répétition. L'opération est programmée à l'EPH de Sétif ; les frais incluent le séjour, les examens et le suivi post-opératoire.",
    urgency: "HIGH",
    targetAmount: 1_200_000,
    verifiedTargetAmount: 1_200_000,
    status: "ACTIVE",
    adminEvaluation:
      "Malformation rénale congénitale documentée par échographie et bilan à l'EPH Sétif. Chirurgie pédiatrique programmée. Devis vérifié : 1 200 000 DA.",
    costItems: [
      { labelFr: "Chirurgie pédiatrique", labelAr: "الجراحة عند الأطفال", amount: 720_000 },
      { labelFr: "Hospitalisation & soins", labelAr: "الإقامة والعناية", amount: 300_000 },
      { labelFr: "Examens & imagerie", labelAr: "الفحوصات والتصوير الطبي", amount: 180_000 },
    ],
    submittedAt: CREATED_AT.a4,
    activatedAt: dAgo(7),
    media: [
      { kind: "PHOTO", url: "/seed/case-child-care.jpg", caption: "Lina avec sa poupée préférée", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Ordonnance pédiatrique" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis de l'intervention" },
    ],
    messages: [
      { anonymous: true, body: "ربي يشفيها ويقر عين والديها.", days: 4 },
      { donor: "yasmine", body: "Plein de courage à la petite Lina.", days: 2 },
    ],
  },
  {
    slug: "a5",
    owner: "taleb",
    patientName: "Ahmed Taleb",
    age: 63,
    gender: "M",
    relation: "Père",
    wilayaCode: 9,
    specialty: "CHRONIC_MEDS",
    hospital: "CHU Frantz Fanon — Blida",
    summary:
      "Ahmed, 63 ans, diabétique et insuffisant rénal chronique, suit depuis 3 ans des séances de dialyse trois fois par semaine au CHU Frantz Fanon. Ce dossier couvre une année complète de traitement : séances de dialyse, érythropoïétine, insuline et médicaments associés.",
    urgency: "NORMAL",
    targetAmount: 720_000,
    verifiedTargetAmount: 720_000,
    status: "ACTIVE",
    adminEvaluation:
      "Insuffisance rénale chronique terminale confirmée par le bilan néphrologique du CHU Frantz Fanon. Traitement annuel de dialyse et médicaments associés validé à 720 000 DA.",
    costItems: [
      { labelFr: "Séances de dialyse (1 an)", labelAr: "جلسات تصفية الدم (سنة كاملة)", amount: 480_000 },
      { labelFr: "Érythropoïétine & fer", labelAr: "الإريثروبويتين والحديد", amount: 140_000 },
      { labelFr: "Insuline & traitements associés", labelAr: "الأنسولين والأدوية المرافقة", amount: 100_000 },
    ],
    submittedAt: CREATED_AT.a5,
    activatedAt: dAgo(18),
    media: [
      { kind: "PHOTO", url: "/seed/case-chronic.jpg", caption: "Ahmed à la maison", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Ordonnance néphrologie" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis annuel de dialyse" },
    ],
    messages: [{ donor: "samira", body: "Que Dieu soulage vos douleurs, courage.", days: 5 }],
  },
  {
    slug: "a6",
    owner: "saadi",
    patientName: "Meriem Saadi",
    age: 29,
    gender: "F",
    relation: "Épouse",
    wilayaCode: 15,
    specialty: "PROSTHETICS",
    hospital: "CHU Nedir Mohamed — Tizi Ouzou",
    summary:
      "Meriem, 29 ans, a perdu l'avant-bras gauche lors d'un accident domestique. Pour retrouver son autonomie et reprendre son métier de coiffeuse, elle a besoin d'une prothèse myoélectrique sur mesure, adaptée et réglée aux ateliers du CHU de Tizi Ouzou.",
    urgency: "NORMAL",
    targetAmount: 480_000,
    verifiedTargetAmount: 480_000,
    status: "ACTIVE",
    adminEvaluation:
      "Amputation de l'avant-bras gauche documentée. Prothèse myoélectrique sur mesure prescrite par le service de médecine physique du CHU Nedir Mohamed. Devis vérifié : 480 000 DA.",
    costItems: [
      { labelFr: "Prothèse myoélectrique", labelAr: "طرف اصطناعي كهربائي", amount: 380_000 },
      { labelFr: "Adaptation & réglage", labelAr: "الملاءمة والضبط", amount: 60_000 },
      { labelFr: "Rééducation fonctionnelle", labelAr: "إعادة التأهيل الوظيفي", amount: 40_000 },
    ],
    submittedAt: CREATED_AT.a6,
    activatedAt: dAgo(15),
    media: [
      { kind: "PHOTO", url: "/seed/case-prosthetics.jpg", caption: "Meriem et son projet de prothèse", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Prescription de prothèse" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis de l'atelier d'appareillage" },
    ],
    messages: [
      { donor: "yasmine", body: "Bon courage Meriem, tu vas y arriver !", days: 6 },
      { anonymous: true, body: "بالتوفيق إن شاء الله.", days: 4 },
    ],
  },
  {
    slug: "a7",
    owner: "meziane",
    patientName: "Sofiane Meziane",
    age: 34,
    gender: "M",
    relation: "Lui-même",
    wilayaCode: 6,
    specialty: "SURGERY",
    hospital: "CHU Khelil Amrane — Béjaïa",
    summary:
      "Sofiane, 34 ans, a été admis aux urgences du CHU de Béjaïa après une hémorragie digestive grave qui a nécessité une intervention chirurgicale immédiate. Le devis couvre le bloc opératoire, la transfusion et une semaine de réanimation.",
    urgency: "URGENT_24H",
    targetAmount: 1_500_000,
    verifiedTargetAmount: 1_500_000,
    status: "ACTIVE",
    adminEvaluation:
      "Hémorragie digestive haute confirmée par l'endoscopie du CHU Khelil Amrane (Béjaïa). Hémostase chirurgicale en urgence indiquée. Devis vérifié à 1 500 000 DA.",
    costItems: [
      { labelFr: "Chirurgie hémostatique", labelAr: "جراحة إيقاف النزيف", amount: 800_000 },
      { labelFr: "Réanimation & transfusion", labelAr: "الإنعاش ونقل الدم", amount: 450_000 },
      { labelFr: "Hospitalisation & médicaments", labelAr: "الإقامة والأدوية", amount: 250_000 },
    ],
    submittedAt: CREATED_AT.a7,
    activatedAt: dAgo(1),
    media: [
      { kind: "PHOTO", url: "/seed/case-urgent-surgery.jpg", caption: "Admission au CHU de Béjaïa", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Compte rendu des urgences" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis de prise en charge urgente" },
    ],
    messages: [{ donor: "karim", body: "Courage Sofiane, on est avec toi.", days: 0.8 }],
  },
  {
    slug: "a8",
    owner: "zerrouki",
    patientName: "Khadija Zerrouki",
    age: 58,
    gender: "F",
    relation: "Mère",
    wilayaCode: 5,
    specialty: "ONCOLOGY",
    hospital: "CHU Batna — Batna",
    summary:
      "Khadija, 58 ans, suit un traitement pour un lymphome depuis 5 mois au CHU de Batna. Les deux prochains cycles de chimiothérapie et la greffe de cellules souches prévue à Alger représentent un coût important pour sa famille d'agriculteurs.",
    urgency: "HIGH",
    targetAmount: 2_100_000,
    verifiedTargetAmount: 2_100_000,
    status: "ACTIVE",
    adminEvaluation:
      "Lymphome confirmé par le service d'hématologie du CHU de Batna. Poursuite de la chimiothérapie et greffe de cellules souches programmée à Alger. Devis vérifié : 2 100 000 DA.",
    costItems: [
      { labelFr: "Chimiothérapie (2 cycles)", labelAr: "العلاج الكيميائي (جلستان)", amount: 900_000 },
      { labelFr: "Greffe de cellules souches", labelAr: "زرع الخلايا الجذعية", amount: 800_000 },
      { labelFr: "Transport & hébergement à Alger", labelAr: "النقل والإقامة بالجزائر العاصمة", amount: 200_000 },
      { labelFr: "Examens & suivi", labelAr: "الفحوصات والمتابعة", amount: 200_000 },
    ],
    submittedAt: CREATED_AT.a8,
    activatedAt: dAgo(22),
    media: [
      { kind: "PHOTO", url: "/seed/case-oncology-woman.jpg", caption: "Khadija avec ses petits-enfants", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Protocole d'hématologie" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis des soins" },
      { kind: "LAB", url: "/seed/bilan-medical.svg", caption: "Bilan hématologique" },
    ],
    messages: [
      { donor: "samira", body: "Que Dieu vous garde, courage Khadija.", days: 12 },
      { anonymous: true, body: "اللهم اشفها وارفع عنها البلاء.", days: 6 },
    ],
  },
  // ── COMPLETED (success story) ───────────────────────────
  {
    slug: "s1",
    owner: "bensalem",
    patientName: "Amina Bensalem",
    age: 9,
    gender: "F",
    relation: "Fille",
    wilayaCode: 23,
    specialty: "ONCOLOGY",
    hospital: "CHU Ibn Rochd — Annaba",
    summary:
      "Amina, 9 ans, a été diagnostiquée d'une leucémie aiguë lymphoblastique. Pendant 14 mois, sa famille a bénéficié de l'accompagnement du CHU Ibn Rochd d'Annaba : chimiothérapie, hospitalisations et soins de support. Aujourd'hui en rémission complète, Amina a repris l'école et partage son histoire pour remercier chaque donateur.",
    urgency: "NORMAL",
    targetAmount: 1_800_000,
    verifiedTargetAmount: 1_800_000,
    status: "COMPLETED",
    adminEvaluation:
      "Leucémie aiguë lymphoblastique confirmée par le CHU Ibn Rochd (Annaba). Protocole complet de chimiothérapie pédiatrique et hospitalisations. Devis vérifié : 1 800 000 DA.",
    costItems: [
      { labelFr: "Chimiothérapie pédiatrique", labelAr: "العلاج الكيميائي عند الأطفال", amount: 900_000 },
      { labelFr: "Hospitalisations (14 mois)", labelAr: "الإقامة بالمستشفى (14 شهراً)", amount: 500_000 },
      { labelFr: "Soins de support & analyses", labelAr: "العلاج الداعم والتحاليل", amount: 400_000 },
    ],
    submittedAt: CREATED_AT.s1,
    activatedAt: dAgo(58),
    completedAt: dAgo(8),
    media: [
      { kind: "PHOTO", url: "/seed/case-success.jpg", caption: "Amina le jour de sa sortie de l'hôpital", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Protocole de traitement" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis global de prise en charge" },
    ],
    messages: [
      { donor: "amine", body: "Toutes nos prières pour la petite Amina.", days: 40 },
      { anonymous: true, body: "شكراً لكل من ساهم في شفائها.", days: 20 },
      { donor: "samira", body: "Félicitations pour cette belle victoire !", days: 7 },
    ],
    updates: [
      {
        title: "Traitement terminé : Amina est en rémission !",
        body: "Après 14 mois de traitement, les médecins du CHU Ibn Rochd confirment une rémission complète. Amina a sonné la cloche des guérisseurs entourée de sa famille et de l'équipe soignante.",
        mediaUrl: "/seed/case-success.jpg",
        days: 8,
      },
      {
        title: "Retour à l'école",
        body: "Amina a retrouvé ses camarades et sa vie d'enfant. Merci à tous les donateurs et au Fonds de Solidarité Général.",
        days: 4,
      },
    ],
  },
  // ── PENDING_REVIEW ──────────────────────────────────────
  {
    slug: "p1",
    owner: "bouzid",
    patientName: "Ilyes Bouzid",
    age: 11,
    gender: "M",
    relation: "Fils",
    wilayaCode: 13,
    specialty: "SURGERY",
    hospital: "CHU Tidjani Damerdji — Tlemcen",
    summary:
      "Ilyes, 11 ans, doit subir une chirurgie orthopédique du fémur après une chute grave survenue à l'école. Le devis du CHU de Tlemcen couvre l'intervention, les implants et la rééducation nécessaire à sa reprise de la marche.",
    urgency: "HIGH",
    targetAmount: 1_100_000,
    verifiedTargetAmount: null,
    status: "PENDING_REVIEW",
    costItems: [
      { labelFr: "Chirurgie & implants", labelAr: "الجراحة والشرائح الطبية", amount: 700_000 },
      { labelFr: "Hospitalisation", labelAr: "الإقامة بالمستشفى", amount: 250_000 },
      { labelFr: "Rééducation", labelAr: "إعادة التأهيل", amount: 150_000 },
    ],
    submittedAt: CREATED_AT.p1,
    media: [
      { kind: "PHOTO", url: "/seed/case-surgery.jpg", caption: "Ilyes après son plâtre provisoire", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Ordonnance du chirurgien orthopédiste" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis de l'intervention" },
    ],
  },
  {
    slug: "p2",
    owner: "haddad",
    patientName: "Fatima Zohra Haddad",
    age: 67,
    gender: "F",
    relation: "Mère",
    wilayaCode: 12,
    specialty: "CHRONIC_MEDS",
    hospital: "EPH Tébessa — Tébessa",
    summary:
      "Fatima Zohra, 67 ans, veuve et diabétique de type 1, a besoin d'une pompe à insuline et de capteurs pour stabiliser son traitement. Sans cette pompe, les hospitalisations répétées pour hypoglycémies deviennent dangereuses.",
    urgency: "NORMAL",
    targetAmount: 600_000,
    verifiedTargetAmount: null,
    status: "PENDING_REVIEW",
    costItems: [
      { labelFr: "Pompe à insuline & capteurs", labelAr: "مضخة الأنسولين والمستشعرات", amount: 420_000 },
      { labelFr: "Consultations & suivi d'endocrinologie", labelAr: "الاستشارات ومتابعة الغدد الصماء", amount: 80_000 },
      { labelFr: "Médicaments", labelAr: "الأدوية", amount: 100_000 },
    ],
    submittedAt: CREATED_AT.p2,
    media: [
      { kind: "PHOTO", url: "/seed/case-chronic.jpg", caption: "Fatima Zohra à son domicile", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Ordonnance d'endocrinologie" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis fournisseur de la pompe" },
    ],
  },
  {
    slug: "p3",
    owner: "ouldali",
    patientName: "Rayan Ould Ali",
    age: 4,
    gender: "M",
    relation: "Fils",
    wilayaCode: 29,
    specialty: "PEDIATRICS",
    hospital: "EPH Mascara — Mascara",
    summary:
      "Rayan, 4 ans, a ingéré accidentellement un corps étranger qui a nécessité une admission immédiate à l'EPH de Mascara. Une intervention chirurgicale urgente et une semaine de réanimation pédiatrique sont nécessaires.",
    urgency: "URGENT_24H",
    targetAmount: 1_350_000,
    verifiedTargetAmount: null,
    status: "PENDING_REVIEW",
    costItems: [
      { labelFr: "Chirurgie pédiatrique d'urgence", labelAr: "جراحة أطفال مستعجلة", amount: 850_000 },
      { labelFr: "Réanimation & soins intensifs", labelAr: "الإنعاش والعناية المركزة", amount: 350_000 },
      { labelFr: "Examens & médicaments", labelAr: "الفحوصات والأدوية", amount: 150_000 },
    ],
    submittedAt: CREATED_AT.p3,
    media: [
      { kind: "PHOTO", url: "/seed/case-child-care.jpg", caption: "Rayan à la pédiatrie de l'EPH Mascara", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Ordonnance des urgences pédiatriques" },
      { kind: "INVOICE", url: "/seed/devis-hospitalier.svg", caption: "Devis d'intervention urgente" },
    ],
  },
  // ── CHANGES_REQUESTED ───────────────────────────────────
  {
    slug: "c1",
    owner: "brahimi",
    patientName: "Salim Brahimi",
    age: 40,
    gender: "M",
    relation: "Lui-même",
    wilayaCode: 35,
    specialty: "SURGERY",
    hospital: "EPH Boumerdès — Boumerdès",
    summary:
      "Salim, 40 ans, souffre d'une hernie discale invalidante qui l'empêche de travailler depuis 6 mois. Une chirurgie du rachis est proposée à l'EPH de Boumerdès pour lui permettre de reprendre une vie normale et de subvenir aux besoins de ses trois enfants.",
    urgency: "HIGH",
    targetAmount: 800_000,
    verifiedTargetAmount: null,
    status: "CHANGES_REQUESTED",
    adminNote:
      "Merci de joindre le devis original signé et cacheté par l'EPH de Boumerdès ainsi qu'une ordonnance lisible mentionnant le nom du chirurgien. La photo fournie ne permet pas de confirmer l'identité du patient.",
    costItems: [
      { labelFr: "Chirurgie du rachis", labelAr: "جراحة العمود الفقري", amount: 560_000 },
      { labelFr: "Hospitalisation", labelAr: "الإقامة بالمستشفى", amount: 150_000 },
      { labelFr: "Matériel & rééducation", labelAr: "المعدات وإعادة التأهيل", amount: 90_000 },
    ],
    submittedAt: CREATED_AT.c1,
    media: [
      { kind: "PHOTO", url: "/seed/case-consultation.jpg", caption: "Photo fournie par la famille", isCover: true },
      { kind: "PRESCRIPTION", url: "/seed/ordonnance.svg", caption: "Ordonnance peu lisible" },
    ],
  },
  // ── REJECTED ────────────────────────────────────────────
  {
    slug: "r1",
    owner: "larbi",
    patientName: "Mourad Larbi",
    age: 47,
    gender: "M",
    relation: "Lui-même",
    wilayaCode: 18,
    specialty: "OTHER",
    hospital: "—",
    summary:
      "Demande d'aide pour des soins médicaux non précisés dans le dossier initial. Aucun document médical officiel n'a été joint malgré les relances de l'équipe de vérification.",
    urgency: "NORMAL",
    targetAmount: 500_000,
    verifiedTargetAmount: null,
    status: "REJECTED",
    adminNote:
      "Dossier non recevable : aucun document médical officiel (ordonnance, devis ou diagnostic) n'a été fourni malgré deux relances. La plateforme ne peut pas activer un dossier sans preuves vérifiables.",
    costItems: [{ labelFr: "Frais médicaux divers (non justifiés)", labelAr: "مصاريف طبية مختلفة (غير مبررة)", amount: 500_000 }],
    submittedAt: CREATED_AT.r1,
    rejectedAt: dAgo(10),
    media: [{ kind: "PHOTO", url: "/seed/case-consultation.jpg", caption: "Photo sans document médical", isCover: true }],
  },
];

type PaySeed = {
  caseSlug: string | null;
  donor: string;
  amount: number;
  method: PaymentMethod;
  days: number;
  status?: PaymentStatus;
  isAnonymous?: boolean;
  isZakat?: boolean;
  receiptImageUrl?: string;
  adminNote?: string;
};

const PAYMENT_SEEDS: PaySeed[] = [
  // Direct donations — Yacine Mansouri (a1)
  { caseSlug: "a1", donor: "amine", amount: 200_000, method: "CIB", days: 5.8 },
  { caseSlug: "a1", donor: "yasmine", amount: 120_000, method: "EDAHABIA", days: 5.2 },
  { caseSlug: "a1", donor: "karim", amount: 150_000, method: "BARIDIMOB", days: 4.1, receiptImageUrl: "/seed/recu-baridimob.svg" },
  { caseSlug: "a1", donor: "samira", amount: 100_000, method: "CCP", days: 3.8, receiptImageUrl: "/seed/recu-ccp.svg" },
  { caseSlug: "a1", donor: "amine", amount: 140_000, method: "CIB", days: 3, isAnonymous: true },
  { caseSlug: "a1", donor: "yasmine", amount: 100_000, method: "EDAHABIA", days: 2, isAnonymous: true },
  { caseSlug: "a1", donor: "karim", amount: 100_000, method: "CIB", days: 1.1 },
  { caseSlug: "a1", donor: "samira", amount: 100_000, method: "EDAHABIA", days: 0.6 },
  // Direct donations — Nadia Khelifi (a2)
  { caseSlug: "a2", donor: "karim", amount: 400_000, method: "BARIDIMOB", days: 11.5, receiptImageUrl: "/seed/recu-baridimob.svg" },
  { caseSlug: "a2", donor: "samira", amount: 300_000, method: "CIB", days: 10.2 },
  { caseSlug: "a2", donor: "yasmine", amount: 500_000, method: "CIB", days: 9 },
  { caseSlug: "a2", donor: "amine", amount: 300_000, method: "EDAHABIA", days: 6, isZakat: true },
  { caseSlug: "a2", donor: "karim", amount: 264_000, method: "CIB", days: 3.2 },
  { caseSlug: "a2", donor: "samira", amount: 300_000, method: "EDAHABIA", days: 1.6 },
  // Direct donations — Mohamed Cherif Belaid (a3)
  { caseSlug: "a3", donor: "amine", amount: 100_000, method: "CIB", days: 8 },
  { caseSlug: "a3", donor: "yasmine", amount: 119_000, method: "EDAHABIA", days: 6.4 },
  { caseSlug: "a3", donor: "karim", amount: 80_000, method: "BARIDIMOB", days: 4, receiptImageUrl: "/seed/recu-baridimob.svg" },
  { caseSlug: "a3", donor: "samira", amount: 70_000, method: "CCP", days: 2.3, receiptImageUrl: "/seed/recu-ccp.svg" },
  // Direct donations — Lina Benali (a4)
  { caseSlug: "a4", donor: "yasmine", amount: 64_000, method: "CIB", days: 6.5 },
  { caseSlug: "a4", donor: "amine", amount: 120_000, method: "EDAHABIA", days: 3, isAnonymous: true },
  { caseSlug: "a4", donor: "karim", amount: 80_000, method: "CIB", days: 1.3 },
  // Direct donations — Ahmed Taleb (a5)
  { caseSlug: "a5", donor: "samira", amount: 120_000, method: "CIB", days: 16 },
  { caseSlug: "a5", donor: "amine", amount: 96_000, method: "BARIDIMOB", days: 12, receiptImageUrl: "/seed/recu-baridimob.svg" },
  { caseSlug: "a5", donor: "yasmine", amount: 100_000, method: "EDAHABIA", days: 8 },
  { caseSlug: "a5", donor: "karim", amount: 80_000, method: "CCP", days: 4.2, receiptImageUrl: "/seed/recu-ccp.svg" },
  // Direct donations — Meriem Saadi (a6)
  { caseSlug: "a6", donor: "yasmine", amount: 200_000, method: "CIB", days: 13 },
  { caseSlug: "a6", donor: "amine", amount: 141_600, method: "EDAHABIA", days: 9 },
  { caseSlug: "a6", donor: "samira", amount: 100_000, method: "CIB", days: 3.5 },
  // Direct donations — Sofiane Meziane (a7)
  { caseSlug: "a7", donor: "karim", amount: 100_000, method: "CIB", days: 0.9 },
  { caseSlug: "a7", donor: "amine", amount: 80_000, method: "EDAHABIA", days: 0.4 },
  // Direct donations — Khadija Zerrouki (a8)
  { caseSlug: "a8", donor: "samira", amount: 500_000, method: "CIB", days: 21 },
  { caseSlug: "a8", donor: "yasmine", amount: 300_000, method: "EDAHABIA", days: 16 },
  { caseSlug: "a8", donor: "karim", amount: 328_000, method: "CIB", days: 11 },
  { caseSlug: "a8", donor: "amine", amount: 300_000, method: "BARIDIMOB", days: 3, receiptImageUrl: "/seed/recu-baridimob.svg" },
  // Direct donations — Amina Bensalem (s1, completed)
  { caseSlug: "s1", donor: "amine", amount: 250_000, method: "CIB", days: 55 },
  { caseSlug: "s1", donor: "yasmine", amount: 300_000, method: "EDAHABIA", days: 50 },
  { caseSlug: "s1", donor: "karim", amount: 200_000, method: "BARIDIMOB", days: 45, receiptImageUrl: "/seed/recu-baridimob.svg" },
  { caseSlug: "s1", donor: "samira", amount: 350_000, method: "CIB", days: 40 },
  { caseSlug: "s1", donor: "yasmine", amount: 300_000, method: "CIB", days: 35 },
  { caseSlug: "s1", donor: "amine", amount: 200_000, method: "EDAHABIA", days: 30 },
  { caseSlug: "s1", donor: "karim", amount: 200_000, method: "CIB", days: 25 },
  // General Pool contributions (PAID) — 90 000 DA total, 20 000 will be distributed
  { caseSlug: null, donor: "amine", amount: 30_000, method: "CIB", days: 10 },
  { caseSlug: null, donor: "yasmine", amount: 25_000, method: "EDAHABIA", days: 8, isZakat: true },
  { caseSlug: null, donor: "karim", amount: 20_000, method: "CIB", days: 5 },
  { caseSlug: null, donor: "samira", amount: 15_000, method: "CIB", days: 3 },
  // Pending manual proofs (to audit in the Payment Center)
  { caseSlug: "a1", donor: "amine", amount: 5_000, method: "BARIDIMOB", days: 0.2, status: "PENDING", receiptImageUrl: "/seed/recu-baridimob.svg" },
  { caseSlug: null, donor: "yasmine", amount: 3_000, method: "CCP", days: 0.08, status: "PENDING", receiptImageUrl: "/seed/recu-ccp.svg" },
  { caseSlug: "a7", donor: "samira", amount: 10_000, method: "BARIDIMOB", days: 0.04, status: "PENDING", receiptImageUrl: "/seed/recu-baridimob.svg" },
  // Rejected manual proof (history)
  {
    caseSlug: "a2",
    donor: "karim",
    amount: 4_000,
    method: "BARIDIMOB",
    days: 3,
    status: "REJECTED",
    receiptImageUrl: "/seed/recu-baridimob.svg",
    adminNote: "Reçu illisible : le montant et le numéro de transaction sont masqués.",
  },
];

// ───────────────────────────── Main ─────────────────────────────

async function main() {
  ensureEnvFile();
  writeSeedDocs();

  const db = await getDb();

  const [existingAdmin] = await db.select({ id: users.id }).from(users).where(eq(users.email, DEMO_ACCOUNTS.admin.email)).limit(1);
  if (existingAdmin) {
    console.log("• Base déjà initialisée — seed ignoré.");
    await closeDb();
    return;
  }

  // 1. Users
  const hashCache = new Map<string, string>();
  const hash = async (pw: string) => {
    let h = hashCache.get(pw);
    if (!h) {
      h = await bcrypt.hash(pw, 10);
      hashCache.set(pw, h);
    }
    return h;
  };

  const uid: Record<string, string> = {};
  for (const u of USERS) {
    const [row] = await db
      .insert(users)
      .values({
        role: u.role,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        passwordHash: await hash(u.password),
        wilayaCode: u.wilayaCode,
        organization: u.organization ?? null,
        preferredLang: u.preferredLang ?? "ar",
      })
      .returning({ id: users.id });
    uid[u.key] = row.id;
  }
  const userName = new Map(USERS.map((u) => [u.key, u.fullName]));
  console.log(`• ${USERS.length} comptes créés (admin, donateurs, familles).`);

  // 2. Raised amounts derived from direct PAID payments
  const raisedBySlug = new Map<string, number>();
  for (const p of PAYMENT_SEEDS) {
    if ((p.status ?? "PAID") !== "PAID" || !p.caseSlug) continue;
    raisedBySlug.set(p.caseSlug, (raisedBySlug.get(p.caseSlug) ?? 0) + p.amount);
  }

  // 3. Cases + media + messages + updates
  const caseIdBySlug: Record<string, string> = {};
  const codeBySlug: Record<string, string> = {};

  for (let i = 0; i < CASE_SEEDS.length; i++) {
    const c = CASE_SEEDS[i];
    const code = `EK-${YEAR}-${String(i + 1).padStart(4, "0")}`;
    const [row] = await db
      .insert(cases)
      .values({
        code,
        ownerId: uid[c.owner],
        patientName: c.patientName,
        age: c.age,
        gender: c.gender,
        relation: c.relation,
        wilayaCode: c.wilayaCode,
        specialty: c.specialty,
        hospital: c.hospital,
        summary: c.summary,
        urgency: c.urgency,
        targetAmount: c.targetAmount,
        verifiedTargetAmount: c.verifiedTargetAmount,
        raisedAmount: raisedBySlug.get(c.slug) ?? 0,
        status: c.status,
        adminEvaluation: c.adminEvaluation ?? null,
        adminNote: c.adminNote ?? null,
        costItems: c.costItems,
        submittedAt: c.submittedAt,
        activatedAt: c.activatedAt ?? null,
        completedAt: c.completedAt ?? null,
        rejectedAt: c.rejectedAt ?? null,
        createdAt: c.submittedAt,
        updatedAt: c.completedAt ?? c.activatedAt ?? c.submittedAt,
      })
      .returning({ id: cases.id });
    caseIdBySlug[c.slug] = row.id;
    codeBySlug[c.slug] = code;

    if (c.media.length > 0) {
      await db.insert(caseMedia).values(
        c.media.map((m, idx) => ({
          caseId: row.id,
          kind: m.kind,
          url: m.url,
          caption: m.caption ?? null,
          isCover: m.isCover ?? false,
          blurred: m.kind === "PHOTO",
          redacted: false,
          sortOrder: idx,
        })),
      );
    }

    if (c.messages && c.messages.length > 0) {
      await db.insert(messages).values(
        c.messages.map((m) => ({
          caseId: row.id,
          donorId: m.donor ? uid[m.donor] : null,
          displayName: m.anonymous || !m.donor ? null : (userName.get(m.donor) ?? null),
          isAnonymous: Boolean(m.anonymous),
          body: m.body,
          createdAt: dAgo(m.days),
        })),
      );
    }

    if (c.updates && c.updates.length > 0) {
      await db.insert(caseUpdates).values(
        c.updates.map((u) => ({
          caseId: row.id,
          title: u.title,
          body: u.body,
          mediaUrl: u.mediaUrl ?? null,
          storageKey: null,
          createdAt: dAgo(u.days),
        })),
      );
    }
  }
  console.log(`• ${CASE_SEEDS.length} dossiers créés (8 actifs, 1 clôturé, 3 en attente, 1 à compléter, 1 refusé).`);

  // 4. Payments
  const ordered = [...PAYMENT_SEEDS].sort((a, b) => b.days - a.days); // oldest first → chronological receipts
  let receiptSeq = 0;
  const paidIdsByDonor = new Map<string, string[]>();

  for (const p of ordered) {
    const status = p.status ?? "PAID";
    const isPaid = status === "PAID";
    const createdAt = dAgo(p.days);
    const mode: PaymentMode = p.caseSlug ? "DIRECT" : "POOL";
    const isCard = p.method === "CIB" || p.method === "EDAHABIA";
    const provider = isCard ? "sandbox" : "manual";
    const receiptNumber = isPaid ? `EK-R-${YEAR}-${String(++receiptSeq).padStart(5, "0")}` : null;
    const reviewedAt = isPaid && !isCard ? createdAt : status === "REJECTED" ? dAgo(p.days - 1) : null;

    const [row] = await db
      .insert(payments)
      .values({
        receiptNumber,
        donorId: uid[p.donor],
        mode,
        patientId: p.caseSlug ? caseIdBySlug[p.caseSlug] : null,
        amount: p.amount,
        method: p.method,
        status,
        provider,
        providerRef: isCard ? `sbx_${crypto.randomBytes(6).toString("hex")}` : null,
        checkoutUrl: null,
        receiptImageUrl: p.receiptImageUrl ?? (isCard ? null : "/seed/recu-baridimob.svg"),
        isAnonymous: Boolean(p.isAnonymous),
        isZakat: Boolean(p.isZakat),
        adminNote: p.adminNote ?? null,
        createdAt,
        paidAt: isPaid ? createdAt : null,
        reviewedAt,
        reviewedBy: reviewedAt ? uid.admin : null,
      })
      .returning({ id: payments.id });

    if (isPaid) {
      const list = paidIdsByDonor.get(p.donor) ?? [];
      list.push(row.id);
      paidIdsByDonor.set(p.donor, list);
    }
  }
  console.log(`• ${PAYMENT_SEEDS.length} paiements créés (dont ${receiptSeq} payés avec reçus numérotés).`);

  // 5. General Fund — run one demo distribution (20 000 DA, equal split across the 8 active cases)
  const dist = await runPoolDistribution({
    method: "EQUAL",
    amount: 20_000,
    note: "Première répartition de démonstration du Fonds de Solidarité",
    adminId: uid.admin,
  });
  if (dist.ok) {
    console.log(`• Fonds Général : ${dist.amount} DA répartis entre ${dist.allocatedCount} dossiers actifs.`);
  } else {
    console.warn(`• Fonds Général : répartition ignorée (${dist.error}).`);
  }

  // 6. Payouts
  await db.insert(payouts).values([
    {
      caseId: caseIdBySlug.a1,
      amount: 500_000,
      method: "Virement CCP",
      reference: "DOS-2026-0117",
      status: "PROCESSING",
      createdAt: dAgo(2),
      paidAt: null,
    },
    {
      caseId: caseIdBySlug.s1,
      amount: 1_800_000,
      method: "Virement bancaire",
      reference: "VIR-2026-0142",
      status: "PAID",
      createdAt: dAgo(9),
      paidAt: dAgo(8),
    },
  ]);

  // 7. Saved cases for the demo donor
  await db.insert(savedCases).values([
    { donorId: uid.amine, caseId: caseIdBySlug.a1, createdAt: dAgo(5) },
    { donorId: uid.amine, caseId: caseIdBySlug.a2, createdAt: dAgo(9) },
    { donorId: uid.amine, caseId: caseIdBySlug.s1, createdAt: dAgo(7) },
    { donorId: uid.yasmine, caseId: caseIdBySlug.a6, createdAt: dAgo(10) },
  ]);

  // 8. In-app notifications for the demo accounts
  await db.insert(notifications).values([
    {
      userId: uid.amine,
      type: "payment_confirmed",
      titleFr: "Paiement confirmé — merci !",
      titleAr: "تم تأكيد الدفع — شكراً لك!",
      bodyFr: "Votre don au Fonds de Solidarité Général a été confirmé. Votre reçu est disponible.",
      bodyAr: "تم تأكيد تبرعك لصندوق التكافل العام. وصلك متاح الآن.",
      link: "/dashboard/donor",
      readAt: dAgo(9),
      createdAt: dAgo(10),
    },
    {
      userId: uid.amine,
      type: "case_update",
      titleFr: "Mise à jour : Bilan pré-opératoire terminé",
      titleAr: "تحديث: انتهاء الفحوصات قبل العملية",
      bodyFr: `Le dossier de ${"Yacine Mansouri"} (${codeBySlug.a1}) a été mis à jour par sa famille.`,
      bodyAr: `تم تحديث ملف ياسين منصوري (${codeBySlug.a1}) من طرف عائلته.`,
      link: `/patients/${caseIdBySlug.a1}`,
      readAt: null,
      createdAt: dAgo(3),
    },
    {
      userId: uid.mansouri,
      type: "case_activated",
      titleFr: "Votre dossier est en ligne !",
      titleAr: "ملفك أصبح منشوراً!",
      bodyFr: `Le dossier ${codeBySlug.a1} a été vérifié et activé sur la boutique solidaire.`,
      bodyAr: `تم التحقق من الملف ${codeBySlug.a1} ونشره على المتجر التضامني.`,
      link: `/patients/${caseIdBySlug.a1}`,
      readAt: dAgo(4),
      createdAt: dAgo(4),
    },
    {
      userId: uid.mansouri,
      type: "donation_received",
      titleFr: "Nouveau don reçu pour votre dossier",
      titleAr: "تبرع جديد لصالح ملفك",
      bodyFr: "Un don de 100 000 DA vient d'être ajouté à votre dossier.",
      bodyAr: "أُضيف تبرع بمبلغ 100,000 دج إلى ملفك.",
      link: "/dashboard/patient",
      readAt: null,
      createdAt: dAgo(0.6),
    },
    {
      userId: uid.khelifi,
      type: "donation_received",
      titleFr: "Nouveau don reçu pour votre dossier",
      titleAr: "تبرع جديد لصالح ملفك",
      bodyFr: "Un don de 300 000 DA vient d'être ajouté à votre dossier.",
      bodyAr: "أُضيف تبرع بمبلغ 300,000 دج إلى ملفك.",
      link: "/dashboard/patient",
      readAt: null,
      createdAt: dAgo(1.6),
    },
  ]);

  console.log("✔ Seed terminé.");
  console.log("  Comptes de démonstration :");
  console.log(`  • Admin   : ${DEMO_ACCOUNTS.admin.email} / ${DEMO_ACCOUNTS.admin.password}`);
  console.log(`  • Donateur: ${DEMO_ACCOUNTS.donor.email} / ${DEMO_ACCOUNTS.donor.password}`);
  console.log(`  • Patient : ${DEMO_ACCOUNTS.patient.email} / ${DEMO_ACCOUNTS.patient.password}`);
  await closeDb();
}

main().catch(async (err) => {
  console.error("✖ Seed échoué :", err);
  try {
    await closeDb();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
