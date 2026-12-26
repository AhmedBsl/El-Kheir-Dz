import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, payouts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { formatDZD } from "@/lib/format";
import { notifyUser } from "@/lib/notifications";
import { firstZodError, payoutSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);
  if (user.role !== "ADMIN" && kase.ownerId !== user.id) return fail("FORBIDDEN", 403);

  const rows = await db.select().from(payouts).where(eq(payouts.caseId, id)).orderBy(desc(payouts.createdAt));
  return ok({ payouts: rows });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  if (user.role !== "ADMIN") return fail("FORBIDDEN", 403);
  const { id } = await ctx.params;

  const body = await readJson(req);
  const parsed = payoutSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);
  const paid = Boolean((body as { paid?: boolean } | null)?.paid);

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);

  const now = new Date();
  const [payout] = await db
    .insert(payouts)
    .values({
      caseId: kase.id,
      amount: parsed.data.amount,
      method: parsed.data.method,
      reference: parsed.data.reference || null,
      status: paid ? "PAID" : "PROCESSING",
      paidAt: paid ? now : null,
    })
    .returning();

  await notifyUser(db, kase.ownerId, {
    type: "payout_created",
    titleFr: paid ? "Versement effectué" : "Versement en cours de traitement",
    titleAr: paid ? "تم تحويل المبلغ" : "التحويل قيد المعالجة",
    bodyFr: `${paid ? "Un versement" : "Un versement en cours"} de ${formatDZD(payout.amount, "fr")} (${payout.method}) pour le dossier ${kase.code}.`,
    bodyAr: `${paid ? "تم تحويل" : "تحويل قيد المعالجة"} بمبلغ ${formatDZD(payout.amount, "ar")} (${payout.method}) للملف ${kase.code}.`,
    link: `/dashboard/patient`,
  });

  return ok({ payout }, 201);
}
