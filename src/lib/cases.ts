import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/db";
import { caseMedia, caseUpdates, cases, messages, users } from "@/db/schema";
import type { CaseMedia, CaseMessage, CaseStatus, CaseUpdate, PatientCase, Specialty, Urgency } from "@/db/schema";
import { PLATFORM, urgencyWeight } from "@/lib/catalog";
import { progressPercent, remainingAmount } from "@/lib/format";
import { getWilaya } from "@/lib/wilayas";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CaseCard = {
  id: string;
  code: string;
  patientName: string;
  age: number;
  gender: string;
  wilayaCode: number;
  specialty: Specialty;
  urgency: Urgency;
  targetAmount: number;
  goal: number;
  raisedAmount: number;
  status: CaseStatus;
  activatedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  coverUrl: string | null;
  mediaCount: number;
};

export function caseGoal(c: { targetAmount: number; verifiedTargetAmount: number | null }): number {
  return c.verifiedTargetAmount ?? c.targetAmount;
}

async function attachMedia(rows: PatientCase[]): Promise<CaseCard[]> {
  if (rows.length === 0) return [];
  const db = await getDb();
  const ids = rows.map((r) => r.id);
  const media = await db
    .select()
    .from(caseMedia)
    .where(inArray(caseMedia.caseId, ids))
    .orderBy(asc(caseMedia.sortOrder), asc(caseMedia.createdAt));

  const grouped = new Map<string, CaseMedia[]>();
  for (const m of media) {
    const list = grouped.get(m.caseId) ?? [];
    list.push(m);
    grouped.set(m.caseId, list);
  }

  return rows.map((row) => {
    const list = grouped.get(row.id) ?? [];
    const cover = list.find((m) => m.isCover) ?? list.find((m) => m.kind === "PHOTO") ?? list[0];
    return {
      id: row.id,
      code: row.code,
      patientName: row.patientName,
      age: row.age,
      gender: row.gender,
      wilayaCode: row.wilayaCode,
      specialty: row.specialty,
      urgency: row.urgency,
      targetAmount: row.targetAmount,
      goal: caseGoal(row),
      raisedAmount: row.raisedAmount,
      status: row.status,
      activatedAt: row.activatedAt,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      coverUrl: cover?.url ?? null,
      mediaCount: list.length,
    };
  });
}

export type StoreFilters = {
  statuses?: CaseStatus[];
  q?: string;
  wilaya?: number | null;
  specialty?: string | null;
  min?: number | null;
  max?: number | null;
  quick?: "" | "urgent" | "almost" | "new";
  sort?: "" | "newest" | "progress" | "urgent" | "target";
};

/** Public catalog query. Only ACTIVE (storefront) or COMPLETED (success stories) cases are ever returned. */
export async function listPublicCases(filters: StoreFilters = {}): Promise<CaseCard[]> {
  const db = await getDb();
  const allowed: CaseStatus[] = (filters.statuses?.length ? filters.statuses : ["ACTIVE"]).filter(
    (s) => s === "ACTIVE" || s === "COMPLETED",
  );
  if (allowed.length === 0) return [];

  const rows = await db
    .select()
    .from(cases)
    .where(inArray(cases.status, allowed))
    .orderBy(desc(cases.createdAt));
  let cards = await attachMedia(rows);

  if (filters.wilaya) cards = cards.filter((c) => c.wilayaCode === filters.wilaya);
  if (filters.specialty) cards = cards.filter((c) => c.specialty === filters.specialty);
  if (filters.min != null) cards = cards.filter((c) => c.goal >= filters.min!);
  if (filters.max != null) cards = cards.filter((c) => c.goal <= filters.max!);

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    cards = cards.filter((c) => {
      const w = getWilaya(c.wilayaCode);
      return (
        c.patientName.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (w?.fr.toLowerCase().includes(q) ?? false) ||
        (w?.ar.includes(q) ?? false)
      );
    });
  }

  if (filters.quick === "urgent") cards = cards.filter((c) => c.urgency === "URGENT_24H");
  if (filters.quick === "almost") cards = cards.filter((c) => progressPercent(c.raisedAmount, c.goal) >= PLATFORM.almostFundedPercent);
  if (filters.quick === "new") {
    const cutoff = Date.now() - PLATFORM.newlyActivatedDays * 24 * 60 * 60 * 1000;
    cards = cards.filter((c) => c.activatedAt && c.activatedAt.getTime() >= cutoff);
  }

  const sort = filters.sort || "newest";
  cards.sort((a, b) => {
    switch (sort) {
      case "progress":
        return progressPercent(b.raisedAmount, b.goal) - progressPercent(a.raisedAmount, a.goal);
      case "urgent": {
        const w = urgencyWeight(b.urgency) - urgencyWeight(a.urgency);
        if (w !== 0) return w;
        return (b.activatedAt?.getTime() ?? 0) - (a.activatedAt?.getTime() ?? 0);
      }
      case "target":
        return b.goal - a.goal;
      default:
        return (b.activatedAt?.getTime() ?? b.createdAt.getTime()) - (a.activatedAt?.getTime() ?? a.createdAt.getTime());
    }
  });

  return cards;
}

export type CaseDetailData = {
  caseRow: PatientCase;
  media: CaseMedia[];
  messages: CaseMessage[];
  updates: CaseUpdate[];
  owner: { id: string; fullName: string; email: string | null; phone: string | null; organization: string | null };
};

/** Finds a case by UUID or public code, with media, donor wall messages and recovery updates. */
export async function getCaseDetail(idOrCode: string): Promise<CaseDetailData | null> {
  const raw = decodeURIComponent(idOrCode).trim();
  if (!raw) return null;
  const db = await getDb();
  const isUuid = UUID_RE.test(raw);
  const rows = await db
    .select({ caseRow: cases, owner: { id: users.id, fullName: users.fullName, email: users.email, phone: users.phone, organization: users.organization } })
    .from(cases)
    .innerJoin(users, eq(cases.ownerId, users.id))
    .where(isUuid ? eq(cases.id, raw) : eq(cases.code, raw))
    .limit(1);
  const found = rows[0];
  if (!found) return null;

  const [media, msgs, upd] = await Promise.all([
    db
      .select()
      .from(caseMedia)
      .where(eq(caseMedia.caseId, found.caseRow.id))
      .orderBy(asc(caseMedia.sortOrder), asc(caseMedia.createdAt)),
    db
      .select()
      .from(messages)
      .where(eq(messages.caseId, found.caseRow.id))
      .orderBy(desc(messages.createdAt))
      .limit(60),
    db
      .select()
      .from(caseUpdates)
      .where(eq(caseUpdates.caseId, found.caseRow.id))
      .orderBy(desc(caseUpdates.createdAt)),
  ]);

  return { caseRow: found.caseRow, owner: found.owner, media, messages: msgs, updates: upd };
}

export async function getLatestCaseForOwner(ownerId: string): Promise<PatientCase | null> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(cases)
    .where(eq(cases.ownerId, ownerId))
    .orderBy(desc(cases.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function getAllCasesForAdmin(): Promise<PatientCase[]> {
  const db = await getDb();
  return db.select().from(cases).orderBy(desc(cases.submittedAt));
}

export async function getPendingCount(): Promise<number> {
  const db = await getDb();
  const rows = await db
    .select({ id: cases.id })
    .from(cases)
    .where(or(eq(cases.status, "PENDING_REVIEW"), eq(cases.status, "CHANGES_REQUESTED")));
  return rows.length;
}

export function doctorCostSum(items: { amount: number }[]): number {
  return items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
}

export { remainingAmount, progressPercent };
