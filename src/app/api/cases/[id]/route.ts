import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { getCaseDetail } from "@/lib/cases";
import { notifyAdmins } from "@/lib/notifications";
import { caseInputSchema, firstZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const detail = await getCaseDetail(id);
  if (!detail) return fail("NOT_FOUND", 404);

  const status = detail.caseRow.status;
  if (status !== "ACTIVE" && status !== "COMPLETED") {
    const user = await getCurrentUser();
    const isOwner = user?.id === detail.caseRow.ownerId;
    const isAdmin = user?.role === "ADMIN";
    if (!isOwner && !isAdmin) return fail("NOT_FOUND", 404);
  }

  return ok({
    case: detail.caseRow,
    media: detail.media,
    updates: detail.updates,
    messages: detail.messages,
  });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);
  if (kase.ownerId !== user.id && user.role !== "ADMIN") return fail("FORBIDDEN", 403);
  if (kase.status === "ACTIVE" || kase.status === "COMPLETED") return fail("CASE_LOCKED", 409);

  const body = await readJson(req);
  const parsed = caseInputSchema.partial().safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);
  const data = parsed.data;

  const wasRequested = kase.status === "CHANGES_REQUESTED" || kase.status === "REJECTED";
  const now = new Date();

  const [updated] = await db
    .update(cases)
    .set({
      patientName: data.patientName ?? kase.patientName,
      age: data.age ?? kase.age,
      gender: data.gender ?? kase.gender,
      relation: data.relation ?? kase.relation,
      wilayaCode: data.wilayaCode ?? kase.wilayaCode,
      specialty: data.specialty ?? kase.specialty,
      hospital: data.hospital ?? kase.hospital,
      summary: data.summary ?? kase.summary,
      urgency: data.urgency ?? kase.urgency,
      targetAmount: data.targetAmount ?? kase.targetAmount,
      costItems: data.costItems ?? kase.costItems,
      status: "PENDING_REVIEW",
      submittedAt: now,
      rejectedAt: null,
      updatedAt: now,
    })
    .where(eq(cases.id, kase.id))
    .returning();

  if (wasRequested) {
    await notifyAdmins(db, {
      type: "case_resubmitted",
      titleFr: "Dossier modifié par le patient",
      titleAr: "قام المريض بتعديل ملفه",
      bodyFr: `Le dossier ${kase.code} a été mis à jour et attend une nouvelle vérification.`,
      bodyAr: `تم تحديث الملف ${kase.code} وهو بانتظار مراجعة جديدة.`,
      link: `/dashboard/admin/cases/${kase.id}`,
    });
  }

  return ok({ case: updated });
}
