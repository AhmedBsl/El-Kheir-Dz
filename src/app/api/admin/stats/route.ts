import { and, count, eq, or, sum } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok } from "@/lib/api";
import { getPoolStats } from "@/lib/fund";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  if (user.role !== "ADMIN") return fail("FORBIDDEN", 403);

  const db = await getDb();
  const [pending] = await db
    .select({ n: count() })
    .from(cases)
    .where(or(eq(cases.status, "PENDING_REVIEW"), eq(cases.status, "CHANGES_REQUESTED")));
  const [pendingReview] = await db.select({ n: count() }).from(cases).where(eq(cases.status, "PENDING_REVIEW"));
  const [changesReq] = await db.select({ n: count() }).from(cases).where(eq(cases.status, "CHANGES_REQUESTED"));
  const [active] = await db.select({ n: count() }).from(cases).where(eq(cases.status, "ACTIVE"));
  const [completed] = await db.select({ n: count() }).from(cases).where(eq(cases.status, "COMPLETED"));
  const [rejected] = await db.select({ n: count() }).from(cases).where(eq(cases.status, "REJECTED"));
  const [pendingPayments] = await db
    .select({ n: count(), total: sum(payments.amount) })
    .from(payments)
    .where(eq(payments.status, "PENDING"));
  const [proofsToCheck] = await db
    .select({ n: count() })
    .from(payments)
    .where(and(eq(payments.status, "PENDING"), or(eq(payments.method, "BARIDIMOB"), eq(payments.method, "CCP"))));
  const pool = await getPoolStats(db);

  return ok({
    pendingCount: Number(pending?.n ?? 0),
    pendingReview: Number(pendingReview?.n ?? 0),
    changesRequested: Number(changesReq?.n ?? 0),
    activeCount: Number(active?.n ?? 0),
    completedCount: Number(completed?.n ?? 0),
    rejectedCount: Number(rejected?.n ?? 0),
    pendingPayments: Number(pendingPayments?.n ?? 0),
    pendingPaymentsTotal: Number(pendingPayments?.total ?? 0),
    proofsToCheck: Number(proofsToCheck?.n ?? 0),
    poolBalance: pool.balance,
    poolTotal: pool.total,
  });
}
