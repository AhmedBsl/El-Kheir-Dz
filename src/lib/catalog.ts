import {
  Accessibility,
  Baby,
  HeartPulse,
  Pill,
  Ribbon,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

export type Specialty =
  | "SURGERY"
  | "ONCOLOGY"
  | "PEDIATRICS"
  | "CHRONIC_MEDS"
  | "PROSTHETICS"
  | "OTHER";
export type CaseStatus =
  | "PENDING_REVIEW"
  | "CHANGES_REQUESTED"
  | "ACTIVE"
  | "REJECTED"
  | "COMPLETED";
export type Urgency = "URGENT_24H" | "HIGH" | "NORMAL";
export type MediaKind = "PHOTO" | "PRESCRIPTION" | "INVOICE" | "LAB" | "EVALUATION" | "RECOVERY";
export type PaymentMethod = "CIB" | "EDAHABIA" | "BARIDIMOB" | "CCP";
export type PaymentMode = "DIRECT" | "POOL";
export type PaymentStatus = "PENDING" | "PAID" | "REJECTED" | "FAILED";
export type DistributionMethod = "EQUAL" | "URGENCY" | "ALMOST_FUNDED";
export type UserRole = "DONOR" | "PATIENT" | "ADMIN";

export type SpecialtyMeta = {
  value: Specialty;
  fr: string;
  ar: string;
  descFr: string;
  descAr: string;
  icon: LucideIcon;
  gradient: string;
};

export const SPECIALTIES: SpecialtyMeta[] = [
  {
    value: "SURGERY",
    fr: "Chirurgie",
    ar: "الجراحة",
    descFr: "Opérations et interventions chirurgicales",
    descAr: "العمليات والتدخلات الجراحية",
    icon: Stethoscope,
    gradient: "from-emerald-500 to-teal-600",
  },
  {
    value: "ONCOLOGY",
    fr: "Oncologie",
    ar: "الأورام",
    descFr: "Cancérologie, chimiothérapie et radiothérapie",
    descAr: "علاج السرطان والعلاج الكيميائي والإشعاعي",
    icon: Ribbon,
    gradient: "from-rose-500 to-pink-600",
  },
  {
    value: "PEDIATRICS",
    fr: "Pédiatrie",
    ar: "طب الأطفال",
    descFr: "Soins et interventions pour enfants",
    descAr: "العلاج والتدخلات للأطفال",
    icon: Baby,
    gradient: "from-sky-500 to-blue-600",
  },
  {
    value: "CHRONIC_MEDS",
    fr: "Médicaments chroniques",
    ar: "الأدوية المزمنة",
    descFr: "Traitements au long cours (insuline, dialyse, etc.)",
    descAr: "العلاجات طويلة المدى (الأنسولين، التصفية، إلخ)",
    icon: Pill,
    gradient: "from-amber-500 to-orange-600",
  },
  {
    value: "PROSTHETICS",
    fr: "Prothèses & équipements",
    ar: "الأطراف الصناعية والتجهيزات",
    descFr: "Prothèses, fauteuils roulants, équipements médicaux",
    descAr: "الأطراف الصناعية، الكراسي المتحركة، التجهيزات الطبية",
    icon: Accessibility,
    gradient: "from-violet-500 to-purple-600",
  },
  {
    value: "OTHER",
    fr: "Autre",
    ar: "أخرى",
    descFr: "Autres besoins médicaux vérifiés",
    descAr: "احتياجات طبية أخرى موثّقة",
    icon: HeartPulse,
    gradient: "from-slate-500 to-slate-700",
  },
];

const SPECIALTY_MAP = new Map(SPECIALTIES.map((s) => [s.value, s]));

export function specialtyMeta(value: string): SpecialtyMeta {
  return SPECIALTY_MAP.get(value as Specialty) ?? SPECIALTIES[SPECIALTIES.length - 1];
}

export const URGENCIES: { value: Urgency; weight: number; tone: string }[] = [
  { value: "URGENT_24H", weight: 3, tone: "bg-red-500/12 text-red-600 dark:text-red-400 border-red-500/30" },
  { value: "HIGH", weight: 2, tone: "bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/30" },
  { value: "NORMAL", weight: 1, tone: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/25" },
];

export function urgencyWeight(u: string): number {
  return URGENCIES.find((x) => x.value === u)?.weight ?? 1;
}

export const MEDIA_KINDS: MediaKind[] = ["PHOTO", "PRESCRIPTION", "INVOICE", "LAB", "EVALUATION", "RECOVERY"];

export const STATUS_STYLES: Record<CaseStatus, string> = {
  PENDING_REVIEW: "bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/30",
  CHANGES_REQUESTED: "bg-orange-500/12 text-orange-700 dark:text-orange-400 border-orange-500/30",
  ACTIVE: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  REJECTED: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30",
  COMPLETED: "bg-sky-500/12 text-sky-700 dark:text-sky-400 border-sky-500/30",
};

// ───────────── Platform / payment constants ─────────────

export const PLATFORM = {
  minDonation: 500,
  maxDonation: 5_000_000,
  minTarget: 1_000,
  maxTarget: 100_000_000,
  maxFileMB: 8,
  urgentWindowHours: 24,
  almostFundedPercent: 80,
  newlyActivatedDays: 14,
  extensionZipUrl: "/downloads/el-khair-dz-chrome-extension.zip",
  apkUrl: "/downloads/el-khair-dz.apk",
} as const;

/** Demo BaridiMob / CCP coordinates shown to donors for offline transfers. */
export const PAYMENT_INFO = {
  rip: "00799999001234567890",
  ripDisplay: "007 99999 00123456789 12",
  ccp: "0012345678",
  ccpKey: "42",
  ccpDisplay: "0012345678 clé 42",
  accountName: "El-Khair DZ — منصة الخير",
  bank: "Algérie Poste — CCP Alger Centre",
} as const;

/** Indicative Zakat parameters (DZD). Update prices to the current market rate. */
export const ZAKAT = {
  goldPricePerGram: 15_500,
  silverPricePerGram: 220,
  goldNisabGrams: 85,
  silverNisabGrams: 595,
  rate: 0.025,
} as const;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { fr: string; ar: string }> = {
  CIB: { fr: "Carte CIB", ar: "بطاقة CIB" },
  EDAHABIA: { fr: "Carte Edahabia", ar: "بطاقة الذهبية" },
  BARIDIMOB: { fr: "BaridiMob", ar: "بريدي موب" },
  CCP: { fr: "Virement CCP", ar: "تحويل CCP" },
};

export const DEMO_ACCOUNTS = {
  admin: { email: "admin@elkhair-dz.app", password: "Admin@2026" },
  donor: { email: "amine.donor@elkhair-dz.app", password: "Donor@2026" },
  patient: { email: "famille.mansouri@elkhair-dz.app", password: "Patient@2026" },
} as const;
