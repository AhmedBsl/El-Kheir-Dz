import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson, appUrl } from "@/lib/api";
import { createChargilyCheckout, isChargilyConfigured } from "@/lib/chargily";
import { paymentCreateSchema, firstZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);

  const db = await getDb();
  const rows = await db
    .select({
      payment: payments,
      caseCode: cases.code,
      patientName: cases.patientName,
    })
    .from(payments)
    .leftJoin(cases, eq(payments.patientId, cases.id))
    .where(eq(payments.donorId, user.id))
    .orderBy(desc(payments.createdAt));

  return ok({
    items: rows.map((r) => ({ ...r.payment, caseCode: r.caseCode, patientName: r.patientName })),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);

  const body = await readJson(req);
  const parsed = paymentCreateSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const data = parsed.data;
  const db = await getDb();

  let patientId: string | null = null;
  let description = "";

  if (data.mode === "DIRECT") {
    if (!data.patientId) return fail("PATIENT_REQUIRED", 422);
    const [kase] = await db.select().from(cases).where(eq(cases.id, data.patientId)).limit(1);
    // Trust gate: donations are only accepted for ACTIVE (admin-verified) cases.
    if (!kase || kase.status !== "ACTIVE") return fail("CASE_NOT_ACTIVE", 409);
    const goal = kase.verifiedTargetAmount ?? kase.targetAmount;
    if (kase.raisedAmount >= goal) return fail("CASE_FULLY_FUNDED", 409);
    patientId = kase.id;
    description = `Don pour ${kase.patientName} (${kase.code})`;
  } else {
    description = data.isZakat ? "Zakat — Fonds de Solidarité Général El-Khair DZ" : "Fonds de Solidarité Général El-Khair DZ";
  }

  const isCard = data.method === "CIB" || data.method === "EDAHABIA";
  const provider = isCard ? (isChargilyConfigured() ? "chargily" : "sandbox") : "manual";

  const [payment] = await db
    .insert(payments)
    .values({
      donorId: user.id,
      mode: data.mode,
      patientId,
      amount: data.amount,
      method: data.method,
      status: "PENDING",
      provider,
      isZakat: data.isZakat,
      isAnonymous: data.isAnonymous,
    })
    .returning();

  let checkoutUrl: string | null = `/checkout/${payment.id}`;
  let providerRef: string | null = null;

  if (isCard && isChargilyConfigured()) {
    try {
      const base = appUrl();
      const checkout = await createChargilyCheckout({
        amount: payment.amount,
        successUrl: `${base}/checkout/${payment.id}?status=success`,
        failureUrl: `${base}/checkout/${payment.id}?status=failed`,
        backUrl: `${base}/checkout/${payment.id}`,
        description,
        locale: user.preferredLang === "ar" ? "ar" : "fr",
        metadata: { paymentId: payment.id },
      });
      providerRef = checkout.id;
      checkoutUrl = checkout.checkoutUrl;
      await db
        .update(payments)
        .set({ providerRef, checkoutUrl })
        .where(eq(payments.id, payment.id));
    } catch (err) {
      console.error("[payments] chargily checkout failed:", err);
      await db.update(payments).set({ status: "FAILED", adminNote: "Checkout init failed" }).where(eq(payments.id, payment.id));
      return fail("PAYMENT_INIT_FAILED", 502);
    }
  }

  return ok(
    {
      payment: {
        id: payment.id,
        mode: payment.mode,
        amount: payment.amount,
        method: payment.method,
        status: payment.status,
        checkoutUrl,
        providerRef,
      },
    },
    201,
  );
}
