import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok } from "@/lib/api";
import { notifyAdmins } from "@/lib/notifications";
import { isAllowedMime, MAX_UPLOAD_BYTES, saveBuffer } from "@/lib/storage";

/** Uploads the transfer receipt (BaridiMob / CCP) for manual review by an admin. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) return fail("NOT_FOUND", 404);
  if (payment.donorId !== user.id) return fail("FORBIDDEN", 403);
  if (payment.method !== "BARIDIMOB" && payment.method !== "CCP") return fail("NOT_OFFLINE_PAYMENT", 409);
  if (payment.status === "PAID") return fail("ALREADY_PAID", 409);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("INVALID_BODY", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail("FILE_REQUIRED", 400);
  if (file.size === 0) return fail("EMPTY_FILE", 400);
  if (file.size > MAX_UPLOAD_BYTES) return fail("FILE_TOO_LARGE", 413);
  if (!isAllowedMime(file.type)) return fail("UNSUPPORTED_TYPE", 415);

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveBuffer(buffer, file.type, file.name || "receipt", "receipts");

    const [updated] = await db
      .update(payments)
      .set({ receiptImageUrl: saved.url, status: "PENDING", adminNote: null })
      .where(eq(payments.id, payment.id))
      .returning();

    await notifyAdmins(db, {
      type: "payment_proof_uploaded",
      titleFr: "Justificatif de paiement à vérifier",
      titleAr: "وصل دفع بانتظار التحقق",
      bodyFr: `${user.fullName} a envoyé un justificatif pour le paiement ${payment.id.slice(0, 8).toUpperCase()}.`,
      bodyAr: `${user.fullName} أرسل وصلاً للدفع ${payment.id.slice(0, 8).toUpperCase()}.`,
      link: `/dashboard/admin/payments`,
    });

    return ok({ ok: true, url: saved.url, status: updated.status }, 201);
  } catch (err) {
    console.error("[payments/receipt] failed:", err);
    return fail("UPLOAD_FAILED", 500);
  }
}
