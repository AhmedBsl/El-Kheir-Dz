import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { doctorCostSum } from "@/lib/cases";
import { formatDZD } from "@/lib/format";
import { notifyMany, notifyUser } from "@/lib/notifications";
import { adminReviewSchema, firstZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Admin Trust Gate: save evaluation, verify & activate, request docs, reject, pause or complete a case. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  if (user.role !== "ADMIN") return fail("FORBIDDEN", 403);
  const { id } = await ctx.params;

  const body = await readJson(req);
  const parsed = adminReviewSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);
  const data = parsed.data;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);

  const now = new Date();
  const evaluation = (data.adminEvaluation ?? "").trim() || kase.adminEvaluation || "";
  const costItems = data.costItems ?? kase.costItems ?? [];
  const verifiedTarget =
    data.verifiedTargetAmount != null && data.verifiedTargetAmount > 0
      ? data.verifiedTargetAmount
      : (kase.verifiedTargetAmount ?? (doctorCostSum(costItems) > 0 ? doctorCostSum(costItems) : kase.targetAmount));

  const patch: Partial<typeof cases.$inferInsert> = { updatedAt: now };
  if (data.adminEvaluation !== undefined) patch.adminEvaluation = evaluation || null;
  if (data.urgency !== undefined) patch.urgency = data.urgency;
  if (data.specialty !== undefined) patch.specialty = data.specialty;
  if (data.costItems !== undefined) patch.costItems = data.costItems;
  if (data.note !== undefined) patch.adminNote = data.note.trim() || null;

  let notification: { type: string; titleFr: string; titleAr: string; bodyFr: string; bodyAr: string; link: string } | null = null;

  switch (data.action) {
    case "SAVE": {
      if (data.verifiedTargetAmount !== undefined) {
        patch.verifiedTargetAmount = data.verifiedTargetAmount && data.verifiedTargetAmount > 0 ? data.verifiedTargetAmount : null;
      }
      break;
    }
    case "ACTIVATE": {
      if (kase.status === "COMPLETED") return fail("CASE_COMPLETED", 409);
      if (!evaluation) return fail("EVALUATION_REQUIRED", 422);
      patch.adminEvaluation = evaluation;
      patch.verifiedTargetAmount = verifiedTarget;
      patch.status = "ACTIVE";
      patch.activatedAt = now;
      patch.rejectedAt = null;
      notification = {
        type: "case_activated",
        titleFr: "Votre dossier est vérifié et publié",
        titleAr: "تم التحقق من ملفك ونشره",
        bodyFr: `Le dossier ${kase.code} (${kase.patientName}) est désormais ACTIF sur le store solidaire. Objectif vérifié : ${formatDZD(verifiedTarget, "fr")}.`,
        bodyAr: `الملف ${kase.code} (${kase.patientName}) أصبح نشطاً على المتجر التضامني. الهدف الموثّق: ${formatDZD(verifiedTarget, "ar")}.`,
        link: `/patients/${kase.id}`,
      };
      break;
    }
    case "REQUEST_DOCS": {
      if (kase.status === "COMPLETED") return fail("CASE_COMPLETED", 409);
      const note = (data.note ?? "").trim();
      if (!note) return fail("NOTE_REQUIRED", 422);
      patch.status = "CHANGES_REQUESTED";
      patch.adminNote = note;
      notification = {
        type: "case_changes_requested",
        titleFr: "Documents complémentaires demandés",
        titleAr: "مطلوب وثائق إضافية",
        bodyFr: `Pour le dossier ${kase.code} : ${note}`,
        bodyAr: `بخصوص الملف ${kase.code}: ${note}`,
        link: `/dashboard/patient`,
      };
      break;
    }
    case "REJECT": {
      if (kase.status === "COMPLETED") return fail("CASE_COMPLETED", 409);
      patch.status = "REJECTED";
      patch.rejectedAt = now;
      notification = {
        type: "case_rejected",
        titleFr: "Dossier non conforme",
        titleAr: "ملف غير مطابق",
        bodyFr: `Le dossier ${kase.code} a été rejeté.${data.note ? ` Motif : ${data.note}` : ""}`,
        bodyAr: `تم رفض الملف ${kase.code}.${data.note ? ` السبب: ${data.note}` : ""}`,
        link: `/dashboard/patient`,
      };
      break;
    }
    case "PAUSE": {
      if (kase.status !== "ACTIVE") return fail("NOT_ACTIVE", 409);
      patch.status = "PENDING_REVIEW";
      patch.adminNote = (data.note ?? "").trim() || kase.adminNote || "Dossier mis en pause par l'administration.";
      notification = {
        type: "case_paused",
        titleFr: "Dossier temporairement mis en pause",
        titleAr: "تم إيقاف الملف مؤقتاً",
        bodyFr: `Le dossier ${kase.code} est retiré du store jusqu'à nouvel examen.${data.note ? ` Note : ${data.note}` : ""}`,
        bodyAr: `تم سحب الملف ${kase.code} من المتجر إلى غاية مراجعة جديدة.${data.note ? ` ملاحظة: ${data.note}` : ""}`,
        link: `/dashboard/patient`,
      };
      break;
    }
    case "COMPLETE": {
      if (kase.status !== "ACTIVE" && kase.status !== "COMPLETED") return fail("NOT_ACTIVE", 409);
      patch.status = "COMPLETED";
      patch.completedAt = kase.completedAt ?? now;
      notification = {
        type: "case_completed",
        titleFr: "Dossier clôturé avec succès",
        titleAr: "تم إغلاق الملف بنجاح",
        bodyFr: `Le dossier ${kase.code} rejoint les histoires de réussite. Merci aux donateurs !`,
        bodyAr: `الملف ${kase.code} انتقل إلى قصص النجاح. شكراً للمتبرعين!`,
        link: `/patients/${kase.id}`,
      };
      break;
    }
  }

  const [updated] = await db.update(cases).set(patch).where(eq(cases.id, kase.id)).returning();

  if (notification) {
    await notifyUser(db, kase.ownerId, notification);
  }

  if (data.action === "COMPLETE") {
    const donors = await db
      .select({ donorId: payments.donorId })
      .from(payments)
      .where(and(eq(payments.patientId, kase.id), eq(payments.mode, "DIRECT"), eq(payments.status, "PAID")));
    const ids = donors.map((d) => d.donorId).filter((uid) => uid !== kase.ownerId);
    if (ids.length > 0) {
      await notifyMany(db, ids, {
        type: "case_completed",
        titleFr: `Grâce à vous : ${kase.patientName}`,
        titleAr: `بفضلكم: ${kase.patientName}`,
        bodyFr: `Le dossier ${kase.code} que vous avez soutenu est clôturé et publié dans les histoires de réussite.`,
        bodyAr: `الملف ${kase.code} الذي دعمتموه أُغلق ونُشر في قصص النجاح.`,
        link: `/patients/${kase.id}`,
      });
    }
  }

  return ok({ case: updated });
}
