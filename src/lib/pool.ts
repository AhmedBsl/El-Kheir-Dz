import { urgencyWeight, type DistributionMethod } from "@/lib/catalog";

export type PoolCase = {
  id: string;
  code: string;
  patientName: string;
  urgency: string;
  raisedAmount: number;
  targetAmount: number;
  status: string;
};

export type PoolAlloc = { caseId: string; amount: number };

export type PoolPlan = {
  allocations: PoolAlloc[];
  allocated: number;
  unallocated: number;
};

export function poolRemaining(c: Pick<PoolCase, "raisedAmount" | "targetAmount">): number {
  return Math.max(0, c.targetAmount - c.raisedAmount);
}

function waterFill(
  eligible: PoolCase[],
  budget: number,
  weightOf: (c: PoolCase) => number,
  alloc: Map<string, number>,
) {
  type Slot = { c: PoolCase; rem: number; w: number };
  let left = budget;
  let active: Slot[] = eligible.map((c) => ({ c, rem: poolRemaining(c), w: weightOf(c) }));
  let guard = 0;

  while (left > 0 && active.length > 0 && guard++ < 400) {
    const totalW = active.reduce((s, x) => s + x.w, 0);
    if (totalW <= 0) break;
    const shares = active.map((x) => ({ ...x, share: Math.floor((left * x.w) / totalW) }));

    if (shares.every((s) => s.share === 0)) {
      const ordered = [...active].sort((a, b) => b.w - a.w || b.rem - a.rem || a.c.id.localeCompare(b.c.id));
      for (const x of ordered) {
        if (left <= 0) break;
        const give = Math.min(1, x.rem);
        if (give > 0) {
          alloc.set(x.c.id, (alloc.get(x.c.id) ?? 0) + give);
          x.rem -= give;
          left -= give;
        }
      }
      active = active.filter((x) => x.rem > 0);
      continue;
    }

    let distributed = 0;
    for (const s of shares) {
      const give = Math.min(s.share, s.rem);
      if (give > 0) {
        alloc.set(s.c.id, (alloc.get(s.c.id) ?? 0) + give);
        s.rem -= give;
        left -= give;
        distributed += give;
      }
    }
    active = shares.filter((s) => s.rem > 0).map(({ share: _share, ...rest }) => rest);
    if (distributed === 0) break;
  }

  // Distribute any small leftover (less than one unit per case) one dinar at a time.
  let guard2 = 0;
  while (left > 0 && guard2++ < 10_000) {
    const ordered = [...active].sort((a, b) => b.w - a.w || b.rem - a.rem || a.c.id.localeCompare(b.c.id));
    let progressed = false;
    for (const x of ordered) {
      if (left <= 0) break;
      if (x.rem > 0) {
        alloc.set(x.c.id, (alloc.get(x.c.id) ?? 0) + 1);
        x.rem -= 1;
        left -= 1;
        progressed = true;
      }
    }
    if (!progressed) break;
  }
}

/**
 * Computes how a General Fund amount is split across ACTIVE verified cases.
 * Every allocation is capped by the case's remaining need (never over-funds).
 */
export function buildPoolPlan(cases: PoolCase[], amount: number, method: DistributionMethod): PoolPlan {
  const budget = Math.max(0, Math.floor(amount || 0));
  const eligible = cases.filter((c) => c.status === "ACTIVE" && poolRemaining(c) > 0);
  const alloc = new Map<string, number>();

  if (budget <= 0 || eligible.length === 0) {
    return { allocations: [], allocated: 0, unallocated: budget };
  }

  if (method === "ALMOST_FUNDED") {
    const sorted = [...eligible].sort((a, b) => {
      const pa = a.raisedAmount / a.targetAmount;
      const pb = b.raisedAmount / b.targetAmount;
      if (pb !== pa) return pb - pa;
      const wa = urgencyWeight(a.urgency);
      const wb = urgencyWeight(b.urgency);
      if (wb !== wa) return wb - wa;
      return a.code.localeCompare(b.code);
    });
    let left = budget;
    for (const c of sorted) {
      if (left <= 0) break;
      const give = Math.min(left, poolRemaining(c));
      if (give > 0) {
        alloc.set(c.id, (alloc.get(c.id) ?? 0) + give);
        left -= give;
      }
    }
  } else if (method === "EQUAL") {
    waterFill(eligible, budget, () => 1, alloc);
  } else {
    waterFill(eligible, budget, (c) => urgencyWeight(c.urgency), alloc);
  }

  const allocations: PoolAlloc[] = [...alloc.entries()]
    .filter(([, v]) => v > 0)
    .map(([caseId, v]) => ({ caseId, amount: v }))
    .sort((a, b) => b.amount - a.amount);

  const allocated = allocations.reduce((s, a) => s + a.amount, 0);
  return { allocations, allocated, unallocated: budget - allocated };
}

/**
 * Splits a distribution amount proportionally across paid pool payments by donor.
 * Floor rounding may leave a few unassigned dinars, never over-attributes.
 */
export function attributeDistribution(
  payments: { id: string; donorId: string; amount: number }[],
  distributionAmount: number,
): { paymentId: string; donorId: string; amount: number }[] {
  const total = payments.reduce((s, p) => s + p.amount, 0);
  if (total <= 0 || distributionAmount <= 0) return [];
  const shares: { paymentId: string; donorId: string; amount: number }[] = [];
  for (const p of payments) {
    const share = Math.floor((distributionAmount * p.amount) / total);
    if (share > 0) shares.push({ paymentId: p.id, donorId: p.donorId, amount: share });
  }
  return shares;
}
