import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok } from "@/lib/api";
import { getChargilyCheckout, isChargilyConfigured } from "@/lib/chargily";
import { markPaymentPaid } from "@/lib/donations";

export const dynamic = "force-dynamic";

/** Syncs pending Chargily Pay (CIB / Edahabia) checkouts when webhooks are delayed. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  if (user.role !== "ADMIN") return fail("FORBIDDEN", 403);

  const configured = isChargilyConfigured();
  if (!configured) {
    return ok({ configured: false, checked: 0, paid: 0, failed: 0 });
  }

  const db = await getDb();
  const pending = await db
    .select()
    .from(payments)
    .where(and(eq(payments.status, "PENDING"), eq(payments.provider, "chargily")));

  let checked = 0;
  let paid = 0;
  let failed = 0;

  for (const payment of pending) {
    if (!payment.providerRef) continue;
    checked += 1;
    try {
      const checkout = await getChargilyCheckout(payment.providerRef);
      if (!checkout) continue;
      if (checkout.status === "paid") {
        const result = await markPaymentPaid(payment.id, { reviewedBy: user.id });
        if (result.ok) paid += 1;
      } else if (checkout.status === "failed" || checkout.status === "canceled") {
        await db.update(payments).set({ status: "FAILED", adminNote: `Chargily: ${checkout.status}` }).where(eq(payments.id, payment.id));
        failed += 1;
      }
    } catch (err) {
      console.error("[payments/sync] failed for", payment.id, err);
    }
  }

  return ok({ configured: true, checked, paid, failed });
}
