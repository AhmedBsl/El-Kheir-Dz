import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { fail, ok } from "@/lib/api";
import { isChargilyConfigured, verifyChargilySignature } from "@/lib/chargily";
import { markPaymentPaid } from "@/lib/donations";

type ChargilyEvent = {
  event?: string;
  data?: {
    id?: string;
    status?: string;
    metadata?: { paymentId?: string } | null;
  };
};

/** Chargily Pay v2 webhook: syncs CIB/Edahabia checkouts with our ledger. */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("signature");

  if (process.env.CHARGILY_WEBHOOK_SECRET && !verifyChargilySignature(raw, signature)) {
    return fail("INVALID_SIGNATURE", 401);
  }

  let payload: ChargilyEvent;
  try {
    payload = JSON.parse(raw) as ChargilyEvent;
  } catch {
    return fail("INVALID_JSON", 400);
  }

  const event = payload.event ?? "";
  const data = payload.data ?? {};
  const db = await getDb();

  let payment = null;
  if (data.id) {
    const rows = await db.select().from(payments).where(eq(payments.providerRef, data.id)).limit(1);
    payment = rows[0] ?? null;
  }
  if (!payment && data.metadata?.paymentId) {
    const rows = await db.select().from(payments).where(eq(payments.id, data.metadata.paymentId)).limit(1);
    payment = rows[0] ?? null;
  }
  if (!payment) return ok({ received: true, ignored: "PAYMENT_NOT_FOUND" });

  if (event === "checkout.paid" || data.status === "paid") {
    if (isChargilyConfigured() || payment.provider === "chargily") {
      await markPaymentPaid(payment.id);
    }
    return ok({ received: true, status: "PAID" });
  }

  if (event === "checkout.failed" || event === "checkout.canceled" || data.status === "failed" || data.status === "canceled") {
    if (payment.status === "PENDING") {
      await db.update(payments).set({ status: "FAILED", adminNote: `Chargily: ${event}` }).where(eq(payments.id, payment.id));
    }
    return ok({ received: true, status: "FAILED" });
  }

  return ok({ received: true, ignored: event });
}
