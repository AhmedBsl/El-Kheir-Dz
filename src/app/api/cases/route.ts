import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { listPublicCases, type StoreFilters } from "@/lib/cases";
import { notifyAdmins } from "@/lib/notifications";
import { caseInputSchema, firstZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sp = url.searchParams;

  const tab = sp.get("tab");
  const statusParam = sp.get("status");
  let statuses: StoreFilters["statuses"] = ["ACTIVE"];
  if (tab === "stories") statuses = ["COMPLETED"];
  if (statusParam === "COMPLETED") statuses = ["COMPLETED"];
  if (statusParam === "CLOSED_PUBLIC") statuses = ["ACTIVE", "COMPLETED"];
  if (statusParam === "ACTIVE") statuses = ["ACTIVE"];

  const num = (k: string) => {
    const raw = sp.get(k);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : null;
  };

  const sortRaw = sp.get("sort") ?? "";
  const sort: StoreFilters["sort"] = ["newest", "progress", "urgent", "target"].includes(sortRaw)
    ? (sortRaw as StoreFilters["sort"])
    : "newest";

  const quickRaw = sp.get("quick") ?? "";
  const quick: StoreFilters["quick"] = ["urgent", "almost", "new"].includes(quickRaw)
    ? (quickRaw as StoreFilters["quick"])
    : "";

  const limitRaw = num("limit");
  const limit = limitRaw && limitRaw > 0 ? Math.min(limitRaw, 200) : 60;

  const cards = await listPublicCases({
    statuses,
    q: sp.get("q") ?? undefined,
    wilaya: num("wilaya"),
    specialty: sp.get("specialty") || null,
    min: num("min"),
    max: num("max"),
    quick,
    sort,
  });

  return ok({
    items: cards.slice(0, limit),
    total: cards.length,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  if (user.role !== "PATIENT") return fail("PATIENT_ONLY", 403);

  const body = await readJson(req);
  const parsed = caseInputSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const data = parsed.data;
  const db = await getDb();

  const year = new Date().getFullYear();
  const [c] = await db.select({ n: count() }).from(cases);
  let seq = Number(c?.n ?? 0) + 1;
  let code = `EK-${year}-${String(seq).padStart(4, "0")}`;
  // Ensure uniqueness even after deletions
  for (let i = 0; i < 50; i++) {
    const existing = await db.select({ id: cases.id }).from(cases).where(eq(cases.code, code)).limit(1);
    if (existing.length === 0) break;
    seq += 1;
    code = `EK-${year}-${String(seq).padStart(4, "0")}`;
  }

  const [created] = await db
    .insert(cases)
    .values({
      code,
      ownerId: user.id,
      patientName: data.patientName,
      age: data.age,
      gender: data.gender,
      relation: data.relation ?? "",
      wilayaCode: data.wilayaCode,
      specialty: data.specialty,
      hospital: data.hospital,
      summary: data.summary,
      urgency: data.urgency,
      targetAmount: data.targetAmount,
      costItems: data.costItems ?? [],
      status: "PENDING_REVIEW",
      submittedAt: new Date(),
    })
    .returning();

  await notifyAdmins(db, {
    type: "case_submitted",
    titleFr: "Nouveau dossier médical à vérifier",
    titleAr: "ملف طبي جديد بانتظار المراجعة",
    bodyFr: `${data.patientName} — ${code} (${data.specialty}) soumis pour vérification.`,
    bodyAr: `${data.patientName} — ${code} أُرسل للمراجعة والتحقق.`,
    link: `/dashboard/admin/cases/${created.id}`,
  });

  return ok({ case: created }, 201);
}
