import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { caseUpdates, cases, payments, savedCases } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { notifyMany } from "@/lib/notifications";
import { caseUpdateSchema, firstZodError } from "@/lib/validation";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);

  const isOwner = kase.ownerId === user.id;
  const isAdmin = user.role === "ADMIN";
  if (!isOwner && !isAdmin) return fail("FORBIDDEN", 403);
  if (kase.status !== "ACTIVE" && kase.status !== "COMPLETED") return fail("CASE_NOT_PUBLIC", 409);

  const body = await readJson(req);
  const parsed = caseUpdateSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const [update] = await db
    .insert(caseUpdates)
    .values({
      caseId: kase.id,
      title: parsed.data.title,
      body: parsed.data.body,
      mediaUrl: parsed.data.mediaUrl || null,
      storageKey: parsed.data.storageKey || null,
    })
    .returning();

  // Notify donors who paid DIRECT for this case + users who saved it.
  const [donors, savers] = await Promise.all([
    db
      .select({ donorId: payments.donorId })
      .from(payments)
      .where(and(eq(payments.patientId, kase.id), eq(payments.mode, "DIRECT"), eq(payments.status, "PAID"))),
    db.select({ donorId: savedCases.donorId }).from(savedCases).where(eq(savedCases.caseId, kase.id)),
  ]);
  const ids = [...donors.map((d) => d.donorId), ...savers.map((s) => s.donorId)].filter((uid) => uid !== kase.ownerId);

  if (ids.length > 0) {
    await notifyMany(db, ids, {
      type: "case_update",
      titleFr: `Nouvelle mise à jour — ${kase.patientName}`,
      titleAr: `تحديث جديد — ${kase.patientName}`,
      bodyFr: `${parsed.data.title} — dossier ${kase.code}`,
      bodyAr: `${parsed.data.title} — الملف ${kase.code}`,
      link: `/patients/${kase.id}#updates`,
    });
  }

  return ok({ update }, 201);
}
