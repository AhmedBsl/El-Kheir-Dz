import { redirect } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { CalendarClock, History } from "lucide-react";
import { getDb } from "@/db";
import { cases, poolAllocations, poolDistributions } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getPoolStats, previewPoolPlan } from "@/lib/fund";
import { getI18n } from "@/lib/i18n/server";
import { formatDateTime, formatDZD } from "@/lib/format";
import type { DistributionMethod, Urgency } from "@/lib/catalog";
import type { TranslationKey } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { FundDistributor, type FundPreview } from "@/components/admin/fund-distributor";

export const dynamic = "force-dynamic";

const METHOD_KEY: Record<DistributionMethod, TranslationKey> = {
  EQUAL: "checkout.simEqual",
  URGENCY: "checkout.simUrgency",
  ALMOST_FUNDED: "checkout.simAlmost",
};

export default async function AdminFundPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/admin/fund");
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));

  const { t, lang } = await getI18n();
  const db = await getDb();

  const stats = await getPoolStats(db);
  const [initialRaw, dists] = await Promise.all([
    stats.balance > 0 ? previewPoolPlan(stats.balance, "EQUAL") : Promise.resolve(null),
    db.select().from(poolDistributions).orderBy(desc(poolDistributions.createdAt)).limit(20),
  ]);

  const allocs = dists.length
    ? await db
        .select({
          distributionId: poolAllocations.distributionId,
          amount: poolAllocations.amount,
          patientName: cases.patientName,
          code: cases.code,
        })
        .from(poolAllocations)
        .innerJoin(cases, eq(poolAllocations.caseId, cases.id))
        .where(
          inArray(
            poolAllocations.distributionId,
            dists.map((d) => d.id),
          ),
        )
    : [];

  const allocByDist = new Map<string, typeof allocs>();
  for (const a of allocs) {
    const list = allocByDist.get(a.distributionId) ?? [];
    list.push(a);
    allocByDist.set(a.distributionId, list);
  }

  const initialPreview: FundPreview | null = initialRaw
    ? {
        balance: stats.balance,
        plan: { allocations: initialRaw.allocations, allocated: initialRaw.allocated, unallocated: initialRaw.unallocated },
        cases: initialRaw.cases.map((c) => ({
          id: c.id,
          code: c.code,
          patientName: c.patientName,
          urgency: c.urgency as Urgency,
          goal: c.goal,
          raisedAmount: c.raisedAmount,
        })),
      }
    : null;

  return (
    <div className="space-y-5">
      <FundDistributor stats={stats} initialPreview={initialPreview} />

      <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
            <History className="size-5" />
          </span>
          <div>
            <h2 className="text-base font-extrabold">{t("ad.fundHistoryTitle")}</h2>
            <p className="text-xs text-muted-foreground">
              {t("ad.fundDistributed")}: {formatDZD(stats.distributed, lang)}
            </p>
          </div>
        </div>

        {dists.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-center text-sm text-muted-foreground">
            {t("ad.fundHistoryEmpty")}
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {dists.map((d) => {
              const items = allocByDist.get(d.id) ?? [];
              return (
                <li key={d.id} className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                      <CalendarClock className="size-4 text-muted-foreground" />
                      {t("ad.fundHistoryRound", { date: formatDateTime(d.createdAt, lang) })}
                      <Badge variant="soft">{t(METHOD_KEY[d.method])}</Badge>
                    </p>
                    <p className="text-sm font-extrabold tabular-nums text-primary">{formatDZD(d.amount, lang)}</p>
                  </div>
                  <p className="mt-1.5 text-[11px] font-bold text-muted-foreground">
                    {t("ad.fundHistoryCases")} ({items.length})
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {items.map((a) => (
                      <li
                        key={`${d.id}-${a.code}`}
                        className="rounded-full border border-border/70 bg-card px-2.5 py-1 text-[11px] font-semibold"
                      >
                        {t("ad.fundHistoryAlloc", {
                          patient: `${a.patientName} (${a.code})`,
                          amount: formatDZD(a.amount, lang),
                        })}
                      </li>
                    ))}
                  </ul>
                  {d.note ? <p className="mt-2 text-xs text-muted-foreground">{d.note}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
