import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { markPaymentPaid } from "@/lib/donations";

/** Built-in sandbox for CIB / Edahabia cards (used when Chargily Pay is not configured). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) return fail("NOT_FOUND", 404);
  if (payment.donorId !== user.id && user.role !== "ADMIN") return fail("FORBIDDEN", 403);
  if (payment.provider !== "sandbox") return fail("NOT_SANDBOX", 409);
  if (payment.method !== "CIB" && payment.method !== "EDAHABIA") return fail("NOT_CARD_PAYMENT", 409);

  if (payment.status === "PAID") {
    return ok({ status: "PAID", receiptNumber: payment.receiptNumber, alreadyPaid: true });
  }
  if (payment.status === "FAILED" || payment.status === "REJECTED") return fail("PAYMENT_CLOSED", 409);

  const body = (await readJson(req)) as { outcome?: string } | null;
  const outcome = body?.outcome === "failed" ? "failed" : "success";

  if (outcome === "failed") {
    await db.update(payments).set({ status: "FAILED", adminNote: "Sandbox: card declined" }).where(eq(payments.id, payment.id));
    return ok({ status: "FAILED" });
  }

  const result = await markPaymentPaid(payment.id);
  if (!result.ok) return fail(result.error, 400);
  return ok({ status: "PAID", receiptNumber: result.payment.receiptNumber });
}
