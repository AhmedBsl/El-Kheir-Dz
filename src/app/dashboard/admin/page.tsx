import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, count, countDistinct, desc, eq, inArray, sum } from "drizzle-orm";
import {
  ArrowUpRight,
  BadgeCheck,
  Clock,
  HandCoins,
  Layers,
  PartyPopper,
  ReceiptText,
  ShieldAlert,
  Users,
} from "lucide-react";
import { getDb } from "@/db";
import { cases, payments, users } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getPoolStats } from "@/lib/fund";
import { getI18n } from "@/lib/i18n/server";
import { formatDZD, formatShortDate } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/catalog";
import { wilayaName } from "@/lib/wilayas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/admin");
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));

  const { t, lang } = await getI18n();
  const db = await getDb();

  const [pendingRows, activeRow, completedRow, raisedRow, donorRow, pendingPayments, pool] = await Promise.all([
    db
      .select()
      .from(cases)
      .where(inArray(cases.status, ["PENDING_REVIEW", "CHANGES_REQUESTED"]))
      .orderBy(asc(cases.submittedAt))
      .limit(8),
    db.select({ n: count() }).from(cases).where(eq(cases.status, "ACTIVE")),
    db.select({ n: count() }).from(cases).where(eq(cases.status, "COMPLETED")),
    db.select({ total: sum(payments.amount) }).from(payments).where(eq(payments.status, "PAID")),
    db.select({ n: countDistinct(payments.donorId) }).from(payments).where(eq(payments.status, "PAID")),
    db
      .select({
        payment: payments,
        donorName: users.fullName,
        caseCode: cases.code,
        patientName: cases.patientName,
      })
      .from(payments)
      .innerJoin(users, eq(payments.donorId, users.id))
      .leftJoin(cases, eq(payments.patientId, cases.id))
      .where(eq(payments.status, "PENDING"))
      .orderBy(desc(payments.createdAt))
      .limit(6),
    getPoolStats(db),
  ]);

  const pendingCount = pendingRows.length;
  const activeCount = Number(activeRow[0]?.n ?? 0);
  const completedCount = Number(completedRow[0]?.n ?? 0);
  const raised = Number(raisedRow[0]?.total ?? 0);
  const donors = Number(donorRow[0]?.n ?? 0);

  return (
    <div className="space-y-5">
      {/* Stats */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          icon={<ShieldAlert className="size-5" />}
          label={t("ad.statPending")}
          value={pendingCount}
          hint={t("ad.pendingBadge", { count: pendingCount })}
          tone="gold"
        />
        <StatCard icon={<BadgeCheck className="size-5" />} label={t("ad.statActive")} value={activeCount} tone="emerald" />
        <StatCard icon={<PartyPopper className="size-5" />} label={t("ad.statCompleted")} value={completedCount} tone="sky" />
        <StatCard icon={<HandCoins className="size-5" />} label={t("ad.statRaised")} value={formatDZD(raised, lang)} tone="rose" />
        <StatCard icon={<Layers className="size-5" />} label={t("ad.statPoolBalance")} value={formatDZD(pool.balance, lang)} hint={t("ad.statPoolTotal")} tone="violet" />
        <StatCard icon={<Users className="size-5" />} label={t("ad.statDonors")} value={donors} hint={t("ad.statRevenue")} tone="slate" />
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Pending queue */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-amber-500/14 text-amber-600 dark:text-amber-400">
                <ShieldAlert className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("ad.overviewPendingTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("ad.overviewPendingDesc")}</p>
              </div>
            </div>
            {pendingCount > 0 ? <Badge variant="warning">{t("ad.pendingBadge", { count: pendingCount })}</Badge> : null}
          </div>

          {pendingRows.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-center text-sm text-muted-foreground">
              {t("ad.overviewEmpty")}
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {pendingRows.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/30 p-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                      {c.patientName}
                      <span className="font-mono text-[11px] font-semibold text-muted-foreground">{c.code}</span>
                      {c.status === "CHANGES_REQUESTED" ? <Badge variant="warning">{t("ad.queueChanges")}</Badge> : null}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span>{t(`specialty.${c.specialty}`)}</span>
                      <span>{wilayaName(c.wilayaCode, lang)}</span>
                      <span className="font-bold tabular-nums text-foreground">{formatDZD(c.targetAmount, lang)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {t("ad.pendingSince", { when: formatShortDate(c.submittedAt, lang) })}
                      </span>
                    </p>
                  </div>
                  <Button asChild size="sm">
                    <Link href={`/dashboard/admin/cases/${c.id}`}>
                      {t("ad.review")}
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href="/dashboard/admin/pending">
              {t("ad.openQueue")}
              <ArrowUpRight className="size-3.5 rtl:rotate-180" />
            </Link>
          </Button>
        </section>

        <div className="space-y-5 lg:col-span-5">
          {/* Fund */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <Layers className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("ad.overviewFundTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("ad.overviewFundDesc")}</p>
              </div>
            </div>
            <p className="mt-4 text-2xl font-extrabold tabular-nums text-primary">{formatDZD(pool.balance, lang)}</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-muted/40 p-2">
                <dt className="text-[10px] font-bold text-muted-foreground">{t("ad.fundTotal")}</dt>
                <dd className="mt-0.5 truncate text-xs font-extrabold tabular-nums">{formatDZD(pool.total, lang)}</dd>
              </div>
              <div className="rounded-xl bg-muted/40 p-2">
                <dt className="text-[10px] font-bold text-muted-foreground">{t("ad.fundDistributed")}</dt>
                <dd className="mt-0.5 truncate text-xs font-extrabold tabular-nums">{formatDZD(pool.distributed, lang)}</dd>
              </div>
              <div className="rounded-xl bg-muted/40 p-2">
                <dt className="text-[10px] font-bold text-muted-foreground">{t("ad.fundContributors")}</dt>
                <dd className="mt-0.5 text-xs font-extrabold tabular-nums">{pool.contributors}</dd>
              </div>
            </dl>
            <Button asChild size="sm" className="mt-4">
              <Link href="/dashboard/admin/fund">
                {t("ad.openFund")}
                <ArrowUpRight className="size-3.5 rtl:rotate-180" />
              </Link>
            </Button>
          </section>

          {/* Payments */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
                  <ReceiptText className="size-5" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold">{t("ad.overviewPaymentsTitle")}</h2>
                  <p className="text-xs text-muted-foreground">{t("ad.overviewPaymentsDesc")}</p>
                </div>
              </div>
              {pendingPayments.length > 0 ? <Badge variant="danger">{pendingPayments.length}</Badge> : null}
            </div>

            {pendingPayments.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                {t("ad.paymentsEmpty")}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {pendingPayments.map((row) => (
                  <li key={row.payment.id} className="rounded-2xl border border-border/70 bg-muted/30 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold">{row.donorName}</span>
                      <span className="shrink-0 font-extrabold tabular-nums">{formatDZD(row.payment.amount, lang)}</span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                      <span>{PAYMENT_METHOD_LABELS[row.payment.method][lang]}</span>
                      <span>·</span>
                      <span>{t(`ad.mode.${row.payment.mode}`)}</span>
                      {row.caseCode ? (
                        <>
                          <span>·</span>
                          <span className="truncate">{row.patientName} ({row.caseCode})</span>
                        </>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <Button asChild size="sm" className="mt-4">
              <Link href="/dashboard/admin/payments">
                {t("ad.openPayments")}
                <ArrowUpRight className="size-3.5 rtl:rotate-180" />
              </Link>
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
