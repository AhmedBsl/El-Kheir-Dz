import { and, count, countDistinct, eq, sum } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { cases, payments, poolAllocations, poolDistributions, poolShares, users } from "@/db/schema";
import { formatDZD } from "@/lib/format";
import { notifyUser } from "@/lib/notifications";
import { attributeDistribution, buildPoolPlan, type PoolPlan } from "@/lib/pool";
import type { DistributionMethod } from "@/lib/catalog";

export type PoolStats = {
  total: number;
  distributed: number;
  balance: number;
  contributions: number;
  distributions: number;
  contributors: number;
};

export async function getPoolStats(db?: Database): Promise<PoolStats> {
  const d = db ?? (await getDb());
  const [paidPool] = await d
    .select({ total: sum(payments.amount), n: count() })
    .from(payments)
    .where(and(eq(payments.mode, "POOL"), eq(payments.status, "PAID")));
  const [dist] = await d.select({ total: sum(poolDistributions.amount), n: count() }).from(poolDistributions);
  const [contributors] = await d
    .select({ n: countDistinct(payments.donorId) })
    .from(payments)
    .where(and(eq(payments.mode, "POOL"), eq(payments.status, "PAID")));

  const total = Number(paidPool?.total ?? 0);
  const distributed = Number(dist?.total ?? 0);
  return {
    total,
    distributed,
    balance: Math.max(0, total - distributed),
    contributions: Number(paidPool?.n ?? 0),
    distributions: Number(dist?.n ?? 0),
    contributors: Number(contributors?.n ?? 0),
  };
}

/** Live preview / simulation of a pool distribution across currently ACTIVE cases. */
export async function previewPoolPlan(amount: number, method: DistributionMethod): Promise<PoolPlan & { cases: { id: string; code: string; patientName: string; urgency: string; goal: number; raisedAmount: number }[] }> {
  const db = await getDb();
  const rows = await db.select().from(cases).where(eq(cases.status, "ACTIVE"));
  const input = rows.map((c) => ({
    id: c.id,
    code: c.code,
    patientName: c.patientName,
    urgency: c.urgency,
    raisedAmount: c.raisedAmount,
    targetAmount: c.verifiedTargetAmount ?? c.targetAmount,
    status: c.status,
  }));
  const plan = buildPoolPlan(input, amount, method);
  return {
    ...plan,
    cases: rows.map((c) => ({
      id: c.id,
      code: c.code,
      patientName: c.patientName,
      urgency: c.urgency,
      goal: c.verifiedTargetAmount ?? c.targetAmount,
      raisedAmount: c.raisedAmount,
    })),
  };
}

export type DistributeResult =
  | { ok: true; distributionId: string; amount: number; allocatedCount: number; plan: PoolPlan }
  | { ok: false; error: string };

/**
 * Runs the Company General Fund auto-distributor:
 * 1. allocates the available balance (or a partial amount) across ACTIVE cases
 * 2. increments each patient's progress bar
 * 3. attributes the distribution to every contributing donor proportionally
 * 4. notifies patients and contributing donors
 */
export async function runPoolDistribution(params: {
  method: DistributionMethod;
  amount?: number | null;
  note?: string | null;
  adminId: string;
}): Promise<DistributeResult> {
  const db = await getDb();

  const result = await db.transaction(async (tx) => {
    const txdb = tx as unknown as Database;
    const stats = await getPoolStats(txdb);
    const amount = Math.min(stats.balance, params.amount && params.amount > 0 ? params.amount : stats.balance);
    if (amount <= 0) return { ok: false as const, error: "NO_BALANCE" };

    const caseRows = await tx.select().from(cases).where(eq(cases.status, "ACTIVE"));
    const plan = buildPoolPlan(
      caseRows.map((c) => ({
        id: c.id,
        code: c.code,
        patientName: c.patientName,
        urgency: c.urgency,
        raisedAmount: c.raisedAmount,
        targetAmount: c.verifiedTargetAmount ?? c.targetAmount,
        status: c.status,
      })),
      amount,
      params.method,
    );
    if (plan.allocations.length === 0) return { ok: false as const, error: "NO_ACTIVE_CASES" };

    const [distribution] = await tx
      .insert(poolDistributions)
      .values({
        method: params.method,
        amount: plan.allocated,
        note: params.note ?? null,
        createdBy: params.adminId,
      })
      .returning();

    const caseById = new Map(caseRows.map((c) => [c.id, c]));
    const now = new Date();

    for (const alloc of plan.allocations) {
      const kase = caseById.get(alloc.caseId);
      if (!kase) continue;
      await tx.insert(poolAllocations).values({
        distributionId: distribution.id,
        caseId: alloc.caseId,
        amount: alloc.amount,
      });
      await tx
        .update(cases)
        .set({ raisedAmount: kase.raisedAmount + alloc.amount, updatedAt: now })
        .where(eq(cases.id, kase.id));

      await notifyUser(txdb, kase.ownerId, {
        type: "pool_allocation",
        titleFr: "Le Fonds de Solidarité vous a attribué un don",
        titleAr: "صندوق التكافل العام خصص لك تبرعاً",
        bodyFr: `Un montant de ${formatDZD(alloc.amount, "fr")} a été alloué à votre dossier ${kase.code} par le Fonds Général.`,
        bodyAr: `تم تخصيص مبلغ ${formatDZD(alloc.amount, "ar")} لملفك ${kase.code} من صندوق التكافل العام.`,
        link: `/patients/${kase.id}`,
      });
    }

    // Attribute the distribution to the pool's contributing payments.
    const poolPayments = await tx
      .select({ id: payments.id, donorId: payments.donorId, amount: payments.amount })
      .from(payments)
      .where(and(eq(payments.mode, "POOL"), eq(payments.status, "PAID")));

    const shares = attributeDistribution(poolPayments, plan.allocated);
    if (shares.length > 0) {
      await tx.insert(poolShares).values(
        shares.map((s) => ({
          distributionId: distribution.id,
          paymentId: s.paymentId,
          donorId: s.donorId,
          amount: s.amount,
        })),
      );

      const byDonor = new Map<string, number>();
      for (const s of shares) byDonor.set(s.donorId, (byDonor.get(s.donorId) ?? 0) + s.amount);
      const donors = await tx.select({ id: users.id }).from(users).where(eq(users.role, "DONOR"));
      const donorIds = new Set(donors.map((d) => d.id));
      for (const [donorId, share] of byDonor) {
        // Notify every contributor (even if their role changed since, keep it simple).
        if (!donorIds.has(donorId)) continue;
        await notifyUser(txdb, donorId, {
          type: "pool_distributed",
          titleFr: "Votre contribution au Fonds a été répartie",
          titleAr: "تم توزيع مساهمتك في صندوق التكافل",
          bodyFr: `Votre part de ${formatDZD(share, "fr")} a été répartie entre ${plan.allocations.length} patient(s) vérifié(s).`,
          bodyAr: `حصتك البالغة ${formatDZD(share, "ar")} وُزّعت على ${plan.allocations.length} مريضاً موثّقاً.`,
          link: `/dashboard/donor`,
        });
      }
    }

    return { ok: true as const, distributionId: distribution.id, amount: plan.allocated, allocatedCount: plan.allocations.length, plan };
  });

  return result;
}
