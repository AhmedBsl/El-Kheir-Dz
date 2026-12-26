import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { markPaymentPaid } from "@/lib/donations";
import { formatDZD } from "@/lib/format";
import { notifyUser } from "@/lib/notifications";
import { firstZodError, paymentReviewSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Payment & Fraud Audit Center: manual approval/rejection of uploaded BaridiMob/CCP receipts. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  if (user.role !== "ADMIN") return fail("FORBIDDEN", 403);
  const { id } = await ctx.params;

  const body = await readJson(req);
  const parsed = paymentReviewSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) return fail("NOT_FOUND", 404);

  if (parsed.data.action === "APPROVE" || parsed.data.action === "MARK_PAID") {
    const result = await markPaymentPaid(payment.id, { reviewedBy: user.id });
    if (!result.ok) return fail(result.error, 400);
    return ok({ payment: result.payment, alreadyPaid: result.alreadyPaid });
  }

  // REJECT
  const now = new Date();
  const note = parsed.data.note?.trim() || "Justificatif non conforme";
  const [updated] = await db
    .update(payments)
    .set({
      status: payment.status === "PAID" ? payment.status : "REJECTED",
      adminNote: note,
      reviewedAt: now,
      reviewedBy: user.id,
    })
    .where(eq(payments.id, payment.id))
    .returning();

  if (payment.status !== "PAID") {
    await notifyUser(db, payment.donorId, {
      type: "payment_rejected",
      titleFr: "Justificatif de paiement rejeté",
      titleAr: "تم رفض وصل الدفع",
      bodyFr: `Votre paiement de ${formatDZD(payment.amount, "fr")} n'a pas pu être validé. Motif : ${note}`,
      bodyAr: `تعذّر التحقق من دفعكم بمبلغ ${formatDZD(payment.amount, "ar")}. السبب: ${note}`,
      link: `/dashboard/donor`,
    });
  }

  return ok({ payment: updated });
}
