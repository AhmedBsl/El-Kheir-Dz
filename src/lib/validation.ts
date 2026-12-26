import { z } from "zod";

/** Normalizes an Algerian mobile number to E.164 (+2135/6/7XXXXXXXX). Returns null when invalid. */
export function normalizePhone(input: string): string | null {
  let s = input.replace(/[\s\-().]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (s.startsWith("0")) s = "+213" + s.slice(1);
  else if (s.startsWith("213")) s = "+" + s;
  if (!s.startsWith("+213")) return null;
  return /^\+213[567]\d{8}$/.test(s) ? s : null;
}

export function normalizeEmail(input: string): string | null {
  const s = input.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s : null;
}

/** Accepts an email OR an Algerian phone number. Returns the normalized identifier. */
export function normalizeIdentifier(input: string): { email: string | null; phone: string | null } | null {
  const raw = input.trim();
  if (!raw) return null;
  if (raw.includes("@")) {
    const email = normalizeEmail(raw);
    return email ? { email, phone: null } : null;
  }
  const phone = normalizePhone(raw);
  return phone ? { email: null, phone } : null;
}

export const SPECIALTY_VALUES = [
  "SURGERY",
  "ONCOLOGY",
  "PEDIATRICS",
  "CHRONIC_MEDS",
  "PROSTHETICS",
  "OTHER",
] as const;
export const URGENCY_VALUES = ["URGENT_24H", "HIGH", "NORMAL"] as const;
export const METHOD_VALUES = ["CIB", "EDAHABIA", "BARIDIMOB", "CCP"] as const;
export const MEDIA_KIND_VALUES = [
  "PHOTO",
  "PRESCRIPTION",
  "INVOICE",
  "LAB",
  "EVALUATION",
  "RECOVERY",
] as const;
export const DISTRIBUTION_VALUES = ["EQUAL", "URGENCY", "ALMOST_FUNDED"] as const;

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  accountType: z.enum(["DONOR", "PATIENT"]),
  email: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  password: z.string().min(6).max(100),
  wilayaCode: z.coerce.number().int().min(1).max(58).optional().nullable(),
  organization: z.string().trim().max(120).optional().default(""),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(100),
});

export const costItemSchema = z.object({
  labelFr: z.string().trim().min(1).max(120),
  labelAr: z.string().trim().min(1).max(120),
  amount: z.coerce.number().int().min(0).max(1_000_000_000),
});

export const caseInputSchema = z.object({
  patientName: z.string().trim().min(2).max(120),
  age: z.coerce.number().int().min(0).max(120),
  gender: z.enum(["M", "F"]),
  relation: z.string().trim().max(80).optional().default(""),
  wilayaCode: z.coerce.number().int().min(1).max(58),
  specialty: z.enum(SPECIALTY_VALUES),
  hospital: z.string().trim().min(2).max(160),
  summary: z.string().trim().min(20).max(4000),
  urgency: z.enum(URGENCY_VALUES),
  targetAmount: z.coerce.number().int().min(1000).max(100_000_000),
  costItems: z.array(costItemSchema).max(12).optional().default([]),
});

export const mediaInputSchema = z.object({
  kind: z.enum(MEDIA_KIND_VALUES),
  url: z.string().min(1).max(1000),
  storageKey: z.string().max(300).optional().nullable(),
  caption: z.string().trim().max(200).optional().nullable(),
  isCover: z.boolean().optional().default(false),
  blurred: z.boolean().optional().default(false),
});

export const caseUpdateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(3000),
  mediaUrl: z.string().max(1000).optional().nullable(),
  storageKey: z.string().max(300).optional().nullable(),
});

export const messageSchema = z.object({
  body: z.string().trim().min(2).max(600),
  isAnonymous: z.boolean().optional().default(false),
});

export const paymentCreateSchema = z.object({
  mode: z.enum(["DIRECT", "POOL"]),
  patientId: z.string().uuid().optional().nullable(),
  amount: z.coerce.number().int().min(500).max(5_000_000),
  method: z.enum(METHOD_VALUES),
  isZakat: z.boolean().optional().default(false),
  isAnonymous: z.boolean().optional().default(false),
});

export const adminReviewSchema = z.object({
  action: z.enum(["SAVE", "ACTIVATE", "REQUEST_DOCS", "REJECT", "PAUSE", "COMPLETE"]),
  adminEvaluation: z.string().trim().max(4000).optional(),
  verifiedTargetAmount: z.coerce.number().int().min(0).max(100_000_000).optional().nullable(),
  urgency: z.enum(URGENCY_VALUES).optional(),
  specialty: z.enum(SPECIALTY_VALUES).optional(),
  costItems: z.array(costItemSchema).max(12).optional(),
  note: z.string().trim().max(2000).optional(),
});

export const paymentReviewSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "MARK_PAID"]),
  note: z.string().trim().max(600).optional(),
});

export const distributeSchema = z.object({
  method: z.enum(DISTRIBUTION_VALUES),
  amount: z.coerce.number().int().min(1).max(1_000_000_000).optional(),
  note: z.string().trim().max(300).optional(),
});

export const payoutSchema = z.object({
  amount: z.coerce.number().int().min(1).max(1_000_000_000),
  method: z.string().trim().min(2).max(80),
  reference: z.string().trim().max(120).optional().default(""),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({
    p256dh: z.string().min(10).max(500),
    auth: z.string().min(5).max(500),
  }),
});

export function firstZodError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid input";
  return `${issue.path.join(".") || "input"}: ${issue.message}`;
}
