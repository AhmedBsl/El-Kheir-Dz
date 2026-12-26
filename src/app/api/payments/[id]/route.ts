import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, payments, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const rows = await db
    .select({ payment: payments, caseCode: cases.code, patientName: cases.patientName, donorName: users.fullName })
    .from(payments)
    .leftJoin(cases, eq(payments.patientId, cases.id))
    .innerJoin(users, eq(payments.donorId, users.id))
    .where(eq(payments.id, id))
    .limit(1);

  const row = rows[0];
  if (!row) return fail("NOT_FOUND", 404);
  if (row.payment.donorId !== user.id && user.role !== "ADMIN") return fail("FORBIDDEN", 403);

  return ok({ payment: row.payment, caseCode: row.caseCode, patientName: row.patientName, donorName: row.donorName });
}
