import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray, sum } from "drizzle-orm";
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  Bookmark,
  CalendarClock,
  FileHeart,
  Heart,
  HandCoins,
  HandHeart,
  Layers,
  ReceiptText,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { getDb } from "@/db";
import { caseUpdates, cases, payments, poolAllocations, poolDistributions, poolShares, savedCases } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { formatDZD, formatDate, formatShortDate, progressPercent } from "@/lib/format";
import { BADGE_I18N, computeDonorBadges } from "@/lib/badges";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/lib/catalog";
import { wilayaName } from "@/lib/wilayas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/card";
import { EmptyState, Progress } from "@/components/ui/progress";
import { PoolCta } from "@/components/pool-cta";
import { UnsaveButton } from "@/components/dashboard/unsave-button";

export const metadata: Metadata = {
  title: "Portefeuille d'impact — El-Khair DZ",
};

export const dynamic = "force-dynamic";

const METHOD_LABEL_KEYS: Record<string, "checkout.simEqual" | "checkout.simUrgency" | "checkout.simAlmost"> = {
  EQUAL: "checkout.simEqual",
  URGENCY: "checkout.simUrgency",
  ALMOST_FUNDED: "checkout.simAlmost",
};

export default async function DonorDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/donor");
  if (user.role !== "DONOR") redirect(dashboardPathFor(user.role));

  const { t, lang } = await getI18n();
  const db = await getDb();

  const rows = await db
    .select({
      payment: payments,
      caseId: cases.id,
      caseCode: cases.code,
      patientName: cases.patientName,
      caseStatus: cases.status,
      caseGoal: cases.verifiedTargetAmount,
      caseTarget: cases.targetAmount,
      caseRaised: cases.raisedAmount,
      wilayaCode: cases.wilayaCode,
    })
    .from(payments)
    .leftJoin(cases, eq(payments.patientId, cases.id))
    .where(eq(payments.donorId, user.id))
    .orderBy(desc(payments.createdAt));

  const paid = rows.filter((r) => r.payment.status === "PAID");
  const totalDonated = paid.reduce((s, r) => s + r.payment.amount, 0);
  const directTotal = paid.filter((r) => r.payment.mode === "DIRECT").reduce((s, r) => s + r.payment.amount, 0);
  const poolTotal = paid.filter((r) => r.payment.mode === "POOL").reduce((s, r) => s + r.payment.amount, 0);
  const zakatTotal = paid.filter((r) => r.payment.isZakat).reduce((s, r) => s + r.payment.amount, 0);
  const directPatients = new Set(paid.filter((r) => r.payment.mode === "DIRECT" && r.payment.patientId).map((r) => r.payment.patientId)).size;
  const poolCount = paid.filter((r) => r.payment.mode === "POOL").length;
  const zakatCount = paid.filter((r) => r.payment.isZakat).length;

  const { badges, next } = computeDonorBadges({
    totalPaid: totalDonated,
    paidCount: paid.length,
    directPatients,
    zakatCount,
    poolCount,
  });

  // Saved cases (only publicly visible ones are listed)
  const savedRows = await db
    .select({ savedAt: savedCases.createdAt, kase: cases })
    .from(savedCases)
    .innerJoin(cases, eq(savedCases.caseId, cases.id))
    .where(eq(savedCases.donorId, user.id))
    .orderBy(desc(savedCases.createdAt));
  const visibleSaved = savedRows.filter((r) => r.kase.status === "ACTIVE" || r.kase.status === "COMPLETED");

  // General Pool transparency tracker
  const shares = poolTotal > 0
    ? await db
        .select({ share: poolShares, dist: poolDistributions })
        .from(poolShares)
        .innerJoin(poolDistributions, eq(poolShares.distributionId, poolDistributions.id))
        .where(eq(poolShares.donorId, user.id))
        .orderBy(desc(poolDistributions.createdAt))
    : [];
  const attributed = shares.reduce((s, r) => s + r.share.amount, 0);
  const pendingShare = Math.max(0, poolTotal - attributed);

  const distIds = [...new Set(shares.map((r) => r.dist.id))];
  const allocRows = distIds.length
    ? await db
        .select({
          distributionId: poolAllocations.distributionId,
          amount: poolAllocations.amount,
          caseId: cases.id,
          code: cases.code,
          patientName: cases.patientName,
        })
        .from(poolAllocations)
        .innerJoin(cases, eq(poolAllocations.caseId, cases.id))
        .where(inArray(poolAllocations.distributionId, distIds))
    : [];

  const roundsMap = new Map<
    string,
    { id: string; date: Date; method: string; share: number; allocations: { caseId: string; code: string; patientName: string; amount: number }[] }
  >();
  for (const r of shares) {
    const existing = roundsMap.get(r.dist.id);
    if (existing) {
      existing.share += r.share.amount;
    } else {
      roundsMap.set(r.dist.id, { id: r.dist.id, date: r.dist.createdAt, method: r.dist.method, share: r.share.amount, allocations: [] });
    }
  }
  for (const a of allocRows) {
    roundsMap.get(a.distributionId)?.allocations.push({ caseId: a.caseId, code: a.code, patientName: a.patientName, amount: a.amount });
  }
  const rounds = [...roundsMap.values()];

  // Recovery updates for supported + saved cases
  const followedIds = [
    ...new Set([
      ...paid.filter((r) => r.payment.patientId).map((r) => r.payment.patientId!),
      ...savedRows.map((r) => r.kase.id),
    ]),
  ];
  const updates = followedIds.length
    ? await db
        .select({
          update: caseUpdates,
          caseId: cases.id,
          caseCode: cases.code,
          patientName: cases.patientName,
          caseStatus: cases.status,
        })
        .from(caseUpdates)
        .innerJoin(cases, eq(caseUpdates.caseId, cases.id))
        .where(and(inArray(caseUpdates.caseId, followedIds), inArray(cases.status, ["ACTIVE", "COMPLETED"])))
        .orderBy(desc(caseUpdates.createdAt))
        .limit(6)
    : [];

  const badgeTones: Record<string, string> = {
    BRONZE: "from-amber-700 to-orange-800",
    SILVER: "from-slate-400 to-slate-600",
    GOLD: "from-amber-400 to-yellow-500",
    PLATINUM: "from-sky-400 to-indigo-500",
    FIRST: "from-emerald-500 to-teal-600",
    ZAKAT: "from-amber-500 to-yellow-600",
    POOL: "from-teal-500 to-emerald-700",
    MULTI: "from-rose-500 to-pink-600",
  };

  const nextProgress = next ? progressPercent(totalDonated, next.threshold) : 100;

  return (
    <div className="container-page py-6 sm:py-8">
      {/* Greeting banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-6 text-white shadow-lift sm:p-8">
        <div className="absolute inset-0 bg-dots text-white/10" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
              <Heart className="size-3.5" />
              {t("dash.role.DONOR")} · El-Khair DZ
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{t("dash.welcome", { name: user.fullName })}</h1>
            <p className="mt-1.5 max-w-xl text-sm text-emerald-50/90">{t("dd.subtitle")}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button asChild variant="secondary" className="bg-white text-emerald-800 hover:bg-emerald-50">
              <Link href="/">
                <Heart className="size-4" />
                {t("dd.historyEmptyCta")}
              </Link>
            </Button>
            <PoolCta variant="gold" label={t("dd.transparencyCta")} icon="sparkles" />
          </div>
        </div>
      </section>

      {/* Impact stats */}
      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<HandCoins className="size-5" />} label={t("dd.totalDonated")} value={formatDZD(totalDonated, lang)} hint={t("dd.impactDesc")} tone="emerald" />
        <StatCard icon={<Heart className="size-5" />} label={t("dd.patientsHelped")} value={directPatients} hint={`${t("dd.directTotal")} : ${formatDZD(directTotal, lang)}`} tone="rose" />
        <StatCard icon={<ReceiptText className="size-5" />} label={t("dd.donationsCount")} value={paid.length} hint={`${t("dd.poolTotal")} : ${formatDZD(poolTotal, lang)}`} tone="sky" />
        <StatCard icon={<Award className="size-5" />} label={t("dd.badgesEarned")} value={badges.length} hint={t("dd.badgesTitle")} tone="gold" />
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* LEFT */}
        <div className="space-y-5 lg:col-span-8">
          {/* Impact breakdown */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("dd.impactTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("dd.impactDesc")}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { label: t("dd.directTotal"), value: directTotal, bar: "bg-gradient-to-r from-emerald-500 to-teal-500", icon: Heart },
                { label: t("dd.poolTotal"), value: poolTotal, bar: "bg-gradient-to-r from-teal-500 to-sky-500", icon: Layers },
                { label: t("dd.zakatTotal"), value: zakatTotal, bar: "bg-gradient-to-r from-amber-500 to-yellow-500", icon: Sparkles },
              ].map((x) => (
                <div key={x.label} className="rounded-2xl border border-border/70 bg-muted/40 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    <x.icon className="size-3.5 text-primary" />
                    {x.label}
                  </p>
                  <p className="mt-1.5 text-lg font-extrabold tabular-nums">{formatDZD(x.value, lang)}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className={`h-full rounded-full ${x.bar}`} style={{ width: `${totalDonated > 0 ? Math.round((x.value / totalDonated) * 100) : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Badges */}
          <section className="rounded-3xl border border-gold/35 bg-gradient-to-br from-card to-gold-soft/40 p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-gold-soft text-amber-700 dark:text-amber-300">
                <Award className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("dd.badgesTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("dd.badgesDesc")}</p>
              </div>
            </div>
            {badges.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {badges.map((b) => (
                  <span key={b} className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${badgeTones[b] ?? "from-emerald-500 to-teal-600"} px-3 py-1.5 text-xs font-extrabold text-white shadow-sm`}>
                    <BadgeCheck className="size-3.5" />
                    {t(BADGE_I18N[b])}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">{t("dd.badgesDesc")}</p>
            )}
            <div className="mt-4">
              {next ? (
                <>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {t("dd.badgeNext", { badge: t(BADGE_I18N[next.key]), amount: formatDZD(next.threshold, lang) })}
                  </p>
                  <Progress value={nextProgress} className="mt-2 h-2.5" shimmer />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {formatDZD(totalDonated, lang)} / {formatDZD(next.threshold, lang)} ({nextProgress}%)
                  </p>
                </>
              ) : (
                <p className="text-xs font-bold text-primary">{t("dd.badgeMax")}</p>
              )}
            </div>
          </section>

          {/* Donation history */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                <ReceiptText className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("dd.historyTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("dd.historyDesc")}</p>
              </div>
            </div>

            {rows.length === 0 ? (
              <EmptyState
                className="mt-4"
                icon={<HandHeart className="size-6" />}
                title={t("dd.historyEmpty")}
                action={
                  <Button asChild>
                    <Link href="/">{t("dd.historyEmptyCta")}</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="mt-4 space-y-2.5">
                {rows.map((r) => {
                  const p = r.payment;
                  const statusBadge =
                    p.status === "PAID" ? (
                      <Badge variant="success">{t("ad.status.PAID")}</Badge>
                    ) : p.status === "PENDING" ? (
                      <Badge variant="warning">{t("dd.paymentPendingNote")}</Badge>
                    ) : p.status === "REJECTED" ? (
                      <Badge variant="danger">{t("ad.status.REJECTED")}</Badge>
                    ) : (
                      <Badge variant="danger">{t("ad.status.FAILED")}</Badge>
                    );
                  return (
                    <li key={p.id} className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold">
                            {p.mode === "DIRECT" ? (
                              <span className="inline-flex items-center gap-1">
                                <Heart className="size-4 text-rose-500" />
                                {t("dd.typeDirect")}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Layers className="size-4 text-primary" />
                                {t("dd.typePool")}
                              </span>
                            )}
                            {p.mode === "DIRECT" && r.patientName ? (
                              <span className="font-bold text-muted-foreground">· {r.patientName}</span>
                            ) : null}
                            {p.isZakat ? <Badge variant="gold">{t("receipt.zakat")}</Badge> : null}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatDate(p.paidAt ?? p.createdAt, lang)} · {PAYMENT_METHOD_LABELS[p.method as PaymentMethod][lang]}
                            {p.receiptNumber ? (
                              <>
                                {" "}· <span dir="ltr" className="font-mono font-bold text-foreground">{p.receiptNumber}</span>
                              </>
                            ) : null}
                          </p>
                          {p.status === "PENDING" && p.mode === "DIRECT" && p.patientId ? (
                            <Link href={`/patients/${p.patientId}`} className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                              {t("dd.viewCase")}
                              <ArrowUpRight className="size-3" />
                            </Link>
                          ) : null}
                          {p.adminNote && p.status !== "PAID" ? <p className="mt-1 text-[11px] font-semibold text-destructive">{p.adminNote}</p> : null}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className="text-base font-extrabold tabular-nums">{formatDZD(p.amount, lang)}</span>
                          <div className="flex items-center gap-1.5">
                            {statusBadge}
                            {p.status === "PAID" ? (
                              <Button asChild size="sm" variant="outline">
                                <Link href={`/receipt/${p.id}`}>
                                  <ReceiptText className="size-3.5" />
                                  {t("dd.receipt")}
                                </Link>
                              </Button>
                            ) : p.status === "PENDING" && (p.method === "CIB" || p.method === "EDAHABIA") && p.provider === "sandbox" ? (
                              <Button asChild size="sm" variant="outline">
                                <Link href={`/checkout/${p.id}`}>{t("checkout.payNow")}</Link>
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Updates feed */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
                <CalendarClock className="size-5" />
              </span>
              <h2 className="text-base font-extrabold">{t("dd.updatesTitle")}</h2>
            </div>
            {updates.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t("dd.updatesEmpty")}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {updates.map((u) => (
                  <li key={u.update.id} className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-extrabold">{u.update.title}</p>
                      <span className="text-[11px] text-muted-foreground">{formatShortDate(u.update.createdAt, lang)}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{u.update.body}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-primary">{u.patientName} · {u.caseCode}</span>
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/patients/${u.caseId}#updates`}>
                          {t("dd.viewCase")}
                          <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
                        </Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* RIGHT */}
        <div className="space-y-5 lg:col-span-4">
          {/* Pool transparency tracker */}
          <section className="rounded-3xl border border-primary/25 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-primary-soft text-primary">
                <Layers className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold">{t("dd.transparencyTitle")}</h2>
                <p className="text-[11px] leading-snug text-muted-foreground">{t("dd.transparencyDesc")}</p>
              </div>
            </div>

            {poolTotal === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border p-4 text-center">
                <p className="text-xs text-muted-foreground">{t("dd.transparencyNoPool")}</p>
                <PoolCta size="sm" className="mt-3" label={t("dd.transparencyCta")} />
              </div>
            ) : (
              <>
                <dl className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-border/70 bg-muted/40 p-2.5">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t("dd.transparencyPoolTotal")}</dt>
                    <dd className="mt-0.5 text-sm font-extrabold tabular-nums">{formatDZD(poolTotal, lang)}</dd>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-muted/40 p-2.5">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t("dd.transparencyDistributed")}</dt>
                    <dd className="mt-0.5 text-sm font-extrabold tabular-nums text-primary">{formatDZD(attributed, lang)}</dd>
                  </div>
                </dl>
                <div className="mt-2 flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-[11px]">
                  <span className="font-semibold text-amber-800 dark:text-amber-300">{t("dd.transparencyPending")}</span>
                  <span className="font-extrabold tabular-nums text-amber-800 dark:text-amber-300">{formatDZD(pendingShare, lang)}</span>
                </div>

                {rounds.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-border/70 bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">{t("dd.transparencyEmpty")}</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {rounds.map((rd) => (
                      <li key={rd.id} className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                        <p className="text-xs font-extrabold">
                          {t("dd.transparencyRound", { date: formatDate(rd.date, lang), method: t(METHOD_LABEL_KEYS[rd.method] ?? "checkout.simEqual") })}
                        </p>
                        <p className="mt-0.5 text-[11px] font-bold text-primary">{t("dd.transparencyYourShare", { amount: formatDZD(rd.share, lang) })}</p>
                        <ul className="mt-2 space-y-1">
                          {rd.allocations.map((a) => (
                            <li key={a.caseId} className="flex items-center justify-between gap-2 text-[11px]">
                              <Link href={`/patients/${a.caseId}`} className="truncate font-semibold text-muted-foreground hover:text-primary">
                                {a.patientName} · {a.code}
                              </Link>
                              <span className="shrink-0 font-bold tabular-nums">{formatDZD(a.amount, lang)}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          {/* Saved cases */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-gold-soft text-amber-700 dark:text-amber-300">
                <Bookmark className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold">{t("dd.savedTitle")}</h2>
                <p className="text-[11px] leading-snug text-muted-foreground">{t("dd.savedDesc")}</p>
              </div>
            </div>

            {visibleSaved.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">{t("dd.savedEmpty")}</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {visibleSaved.map(({ kase }) => {
                  const goal = kase.verifiedTargetAmount ?? kase.targetAmount;
                  const pct = progressPercent(kase.raisedAmount, goal);
                  return (
                    <li key={kase.id} className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold">{kase.patientName}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {kase.code} · {wilayaName(kase.wilayaCode, lang)}
                          </p>
                        </div>
                        <UnsaveButton caseId={kase.id} />
                      </div>
                      <Progress value={pct} className="mt-2 h-1.5" />
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="font-bold text-foreground">{pct}%</span>
                        <Link href={`/patients/${kase.id}`} className="inline-flex items-center gap-1 font-bold text-primary hover:underline">
                          {t("dd.viewCase")}
                          <ArrowUpRight className="size-3 rtl:-scale-x-100" />
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="rounded-3xl border border-border/70 bg-secondary/40 p-4">
            <p className="flex items-center gap-1.5 text-xs font-extrabold">
              <Users className="size-4 text-primary" />
              {t("home.poolBannerTitle")}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{t("home.poolBannerDesc")}</p>
            <Button asChild variant="outline" size="sm" className="mt-3 w-full">
              <Link href="/#zakat">
                <FileHeart className="size-3.5" />
                {t("home.zakatCta")}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
