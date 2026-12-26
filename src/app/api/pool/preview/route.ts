import { ok } from "@/lib/api";
import { getPoolStats, previewPoolPlan } from "@/lib/fund";
import { DISTRIBUTION_VALUES } from "@/lib/validation";
import type { DistributionMethod } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const amountRaw = Number(sp.get("amount") ?? "0");
  const amount = Number.isFinite(amountRaw) ? Math.min(1_000_000_000, Math.max(0, Math.floor(amountRaw))) : 0;
  const methodRaw = sp.get("method") ?? "EQUAL";
  const method: DistributionMethod = (DISTRIBUTION_VALUES as readonly string[]).includes(methodRaw)
    ? (methodRaw as DistributionMethod)
    : "EQUAL";

  const stats = await getPoolStats();

  if (amount <= 0) {
    return ok({ balance: stats.balance, plan: { allocations: [], allocated: 0, unallocated: 0 }, cases: [] });
  }

  const preview = await previewPoolPlan(amount, method);
  return ok({
    balance: stats.balance,
    plan: {
      allocations: preview.allocations,
      allocated: preview.allocated,
      unallocated: preview.unallocated,
    },
    cases: preview.cases,
  });
}
