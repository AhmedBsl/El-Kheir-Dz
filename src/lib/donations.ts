import { and, count, eq } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { cases, payments, users } from "@/db/schema";
import { formatDZD } from "@/lib/format";
import { notifyUser } from "@/lib/notifications";

export type PaymentRow = typeof payments.$inferSelect;

async function makeReceiptNumber(db: Database): Promise<string> {
  const year = new Date().getFullYear();
  const [c] = await db.select({ n: count() }).from(payments).where(eq(payments.status, "PAID"));
  const next = Number(c?.n ?? 0) + 1;
  return `EK-R-${year}-${String(next).padStart(5, "0")}`;
}

/**
 * Marks a payment as PAID exactly once:
 * - assigns a sequential receipt number
 * - increments the patient's raised amount for DIRECT donations
 * - notifies the patient family and the donor (in-app + Web Push)
 * POOL donations simply become available in the General Fund balance.
 */
export async function markPaymentPaid(
  paymentId: string,
  opts: { reviewedBy?: string } = {},
): Promise<{ ok: true; payment: PaymentRow; alreadyPaid: boolean } | { ok: false; error: string }> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const txdb = tx as unknown as Database;
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    if (!payment) return { ok: false as const, error: "NOT_FOUND" };
    if (payment.status === "PAID") return { ok: true as const, payment, alreadyPaid: true };

    const receiptNumber = payment.receiptNumber ?? (await makeReceiptNumber(txdb));
    const now = new Date();
    const [updated] = await tx
      .update(payments)
      .set({
        status: "PAID",
        paidAt: now,
        receiptNumber,
        reviewedAt: opts.reviewedBy ? now : payment.reviewedAt,
        reviewedBy: opts.reviewedBy ?? payment.reviewedBy,
        adminNote: null,
      })
      .where(eq(payments.id, payment.id))
      .returning();

    const frAmount = formatDZD(payment.amount, "fr");
    const arAmount = formatDZD(payment.amount, "ar");

    if (payment.mode === "DIRECT" && payment.patientId) {
      const [kase] = await tx.select().from(cases).where(eq(cases.id, payment.patientId)).limit(1);
      if (kase) {
        await tx
          .update(cases)
          .set({ raisedAmount: kase.raisedAmount + payment.amount, updatedAt: now })
          .where(eq(cases.id, kase.id));

        await notifyUser(txdb, kase.ownerId, {
          type: "donation_received",
          titleFr: "Nouveau don reçu pour votre dossier",
          titleAr: "تبرع جديد لصالح ملفك",
          bodyFr: `Un don de ${frAmount} vient d'être ajouté à votre dossier ${kase.code}.`,
          bodyAr: `أُضيف تبرع بمبلغ ${arAmount} إلى ملفك ${kase.code}.`,
          link: `/dashboard/patient`,
        });
      }
    }

    const [donor] = await tx.select().from(users).where(eq(users.id, payment.donorId)).limit(1);
    if (donor) {
      await notifyUser(txdb, donor.id, {
        type: "payment_confirmed",
        titleFr: "Paiement confirmé — merci !",
        titleAr: "تم تأكيد الدفع — شكراً لك!",
        bodyFr:
          payment.mode === "DIRECT"
            ? `Votre don de ${frAmount} a été confirmé. Votre reçu ${receiptNumber} est disponible.`
            : `Votre don de ${frAmount} au Fonds de Solidarité Général a été confirmé. Votre reçu ${receiptNumber} est disponible.`,
        bodyAr:
          payment.mode === "DIRECT"
            ? `تم تأكيد تبرعك بمبلغ ${arAmount}. وصل ${receiptNumber} متاح الآن.`
            : `تم تأكيد تبرعك بمبلغ ${arAmount} لصندوق التكافل العام. وصل ${receiptNumber} متاح الآن.`,
        link: `/receipt/${payment.id}`,
      });
    }

    return { ok: true as const, payment: updated, alreadyPaid: false };
  });
}

export async function getPaymentWithDonor(paymentId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      payment: payments,
      donorName: users.fullName,
      donorEmail: users.email,
    })
    .from(payments)
    .innerJoin(users, eq(payments.donorId, users.id))
    .where(eq(payments.id, paymentId))
    .limit(1);
  return rows[0] ?? null;
}
