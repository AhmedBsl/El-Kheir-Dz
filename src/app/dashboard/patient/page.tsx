import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { count, desc, eq } from "drizzle-orm";
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CircleDashed,
  Clock,
  FileHeart,
  HandCoins,
  HeartHandshake,
  Info,
  MapPin,
  MessageCircleHeart,
  PartyPopper,
  PencilLine,
  Plus,
  ShieldCheck,
  ShieldX,
  Stethoscope,
  Upload,
  Wallet,
  XCircle,
} from "lucide-react";
import { getDb } from "@/db";
import { caseMedia, caseUpdates, cases, messages, payouts, payments } from "@/db/schema";
import type { CaseStatus } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { caseGoal, getLatestCaseForOwner } from "@/lib/cases";
import { getI18n } from "@/lib/i18n/server";
import type { TranslationKey } from "@/lib/i18n";
import { formatDZD, formatDate, progressPercent, remainingAmount } from "@/lib/format";
import { wilayaName } from "@/lib/wilayas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Progress } from "@/components/ui/progress";
import { AddDocument } from "@/components/patient/add-document";
import { RecoveryUpdateForm } from "@/components/patient/recovery-update-form";

export const metadata: Metadata = {
  title: "Espace patient — El-Khair DZ",
};

export const dynamic = "force-dynamic";

type TrackerCopy = { title: TranslationKey; desc: TranslationKey; gradient: string; icon: typeof Clock };

const TRACKER: Record<CaseStatus, TrackerCopy> = {
  PENDING_REVIEW: {
    title: "pd.trackerPendingTitle",
    desc: "pd.trackerPendingDesc",
    gradient: "from-amber-500 via-orange-500 to-amber-700",
    icon: Clock,
  },
  CHANGES_REQUESTED: {
    title: "pd.trackerChangesTitle",
    desc: "pd.trackerChangesDesc",
    gradient: "from-orange-500 via-amber-600 to-orange-700",
    icon: PencilLine,
  },
  ACTIVE: {
    title: "pd.trackerActiveTitle",
    desc: "pd.trackerActiveDesc",
    gradient: "from-emerald-600 via-teal-700 to-emerald-900",
    icon: BadgeCheck,
  },
  REJECTED: {
    title: "pd.trackerRejectedTitle",
    desc: "pd.trackerRejectedDesc",
    gradient: "from-rose-600 via-red-700 to-rose-900",
    icon: ShieldX,
  },
  COMPLETED: {
    title: "pd.trackerCompletedTitle",
    desc: "pd.trackerCompletedDesc",
    gradient: "from-sky-600 via-blue-700 to-indigo-900",
    icon: PartyPopper,
  },
};

const PAYOUT_STATUS_KEY: Record<"PROCESSING" | "PAID", TranslationKey> = {
  PROCESSING: "pd.payoutPROCESSING",
  PAID: "pd.payoutPAID",
};

export default async function PatientDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/patient");
  if (user.role !== "PATIENT") redirect(dashboardPathFor(user.role));

  const { t, lang } = await getI18n();
  const db = await getDb();
  const kase = await getLatestCaseForOwner(user.id);

  /* ─────────────── No case yet ─────────────── */
  if (!kase) {
    return (
      <div className="container-page py-6 sm:py-10">
        <div className="mx-auto max-w-2xl">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-6 text-white shadow-lift sm:p-8">
            <div className="absolute inset-0 bg-dots text-white/10" />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
                <FileHeart className="size-3.5" />
                {t("dash.role.PATIENT")} · El-Khair DZ
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{t("pd.title")}</h1>
              <p className="mt-1.5 max-w-xl text-sm text-emerald-50/90">{t("pd.subtitle")}</p>
            </div>
          </div>

          <EmptyState
            className="mt-5 py-14"
            icon={<FileHeart className="size-7" />}
            title={t("pd.noCaseTitle")}
            description={t("pd.noCaseDesc")}
            action={
              <Button asChild size="lg">
                <Link href="/dashboard/patient/wizard">
                  <Plus className="size-4" />
                  {t("pd.startWizard")}
                </Link>
              </Button>
            }
          />

          <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
            {t("pd.privacyNote")}
          </p>
        </div>
      </div>
    );
  }

  /* ─────────────── Load case details ─────────────── */
  const [mediaCountRow, msgs, updates, payoutRows, donorRows] = await Promise.all([
    db.select({ n: count() }).from(caseMedia).where(eq(caseMedia.caseId, kase.id)),
    db.select().from(messages).where(eq(messages.caseId, kase.id)).orderBy(desc(messages.createdAt)).limit(30),
    db.select().from(caseUpdates).where(eq(caseUpdates.caseId, kase.id)).orderBy(desc(caseUpdates.createdAt)),
    db.select().from(payouts).where(eq(payouts.caseId, kase.id)).orderBy(desc(payouts.createdAt)),
    db
      .select({ donorId: payments.donorId })
      .from(payments)
      .where(eq(payments.patientId, kase.id)),
  ]);

  const mediaCount = Number(mediaCountRow[0]?.n ?? 0);
  const paidDonors = new Set(donorRows.map((r) => r.donorId)).size;

  const goal = caseGoal(kase);
  const pct = progressPercent(kase.raisedAmount, goal);
  const remaining = remainingAmount(kase.raisedAmount, goal);
  const funded = kase.raisedAmount >= goal && goal > 0;
  const isPublic = kase.status === "ACTIVE" || kase.status === "COMPLETED";
  const canEdit = !isPublic;
  const tracker = TRACKER[kase.status];
  const TrackerIcon = tracker.icon;

  const stages: { label: string; icon: typeof Clock; state: "done" | "pending" | "rejected"; date: Date | null }[] = [
    { label: t("pd.stageSubmitted"), icon: FileHeart, state: "done", date: kase.submittedAt },
    {
      label: kase.status === "REJECTED" ? t("pd.stageRejected") : t("pd.stageVerified"),
      icon: kase.status === "REJECTED" ? XCircle : BadgeCheck,
      state: kase.activatedAt ? "done" : kase.status === "REJECTED" ? "rejected" : "pending",
      date: kase.activatedAt,
    },
    { label: t("pd.stageFunded"), icon: HandCoins, state: funded ? "done" : "pending", date: null },
    { label: t("pd.stageCompleted"), icon: PartyPopper, state: kase.status === "COMPLETED" ? "done" : "pending", date: kase.completedAt },
  ];

  const specialtyKey = `specialty.${kase.specialty}` as TranslationKey;
  const urgencyKey = `urgency.${kase.urgency}` as TranslationKey;

  return (
    <div className="container-page py-6 sm:py-8">
      {/* Banner */}
      <section className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${tracker.gradient} p-6 text-white shadow-lift sm:p-8`}>
        <div className="absolute inset-0 bg-dots text-white/10" />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
                <FileHeart className="size-3.5" />
                {t("dash.role.PATIENT")} · {kase.code}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-[11px] font-bold">
                <TrackerIcon className="size-3.5" />
                {t(`status.${kase.status}` as TranslationKey)}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{t(tracker.title)}</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-white/85">{t(tracker.desc)}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {isPublic ? (
              <Button asChild variant="secondary" className="bg-white text-slate-900 hover:bg-white/90">
                <Link href={`/patients/${kase.id}`}>
                  <ArrowUpRight className="size-4" />
                  {t("pd.viewPublicPage")}
                </Link>
              </Button>
            ) : null}
            {canEdit ? (
              <Button asChild variant="secondary" className="bg-white/95 text-slate-900 hover:bg-white">
                <Link href="/dashboard/patient/wizard">
                  <PencilLine className="size-4" />
                  {t("pd.editCase")}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Resubmit callout */}
      {kase.status === "CHANGES_REQUESTED" || kase.status === "REJECTED" ? (
        <section className="mt-5 rounded-3xl border border-orange-500/40 bg-orange-500/10 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
                <PencilLine className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("pd.resubmitTitle")}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{t("pd.resubmitDesc")}</p>
                {kase.adminNote ? (
                  <p className="mt-3 whitespace-pre-line rounded-2xl border border-orange-500/30 bg-card p-3 text-sm leading-relaxed">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                      {t("pd.adminNoteTitle")}
                    </span>
                    {kase.adminNote}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button asChild>
                <Link href="/dashboard/patient/wizard">
                  <PencilLine className="size-4" />
                  {t("pd.editCase")}
                </Link>
              </Button>
              <AddDocument caseId={kase.id} />
            </div>
          </div>
        </section>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* ───────────── LEFT ───────────── */}
        <div className="space-y-5 lg:col-span-8">
          {/* Tracker */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <BadgeCheck className="size-5" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold">{t("pd.trackerTitle")}</h2>
                  <p className="text-xs text-muted-foreground">{t(`status.${kase.status}` as TranslationKey)}</p>
                </div>
              </div>
              <Badge variant="outline" className="font-mono text-[11px]">{kase.code}</Badge>
            </div>

            <ol className="mt-5 grid gap-2.5 sm:grid-cols-4">
              {stages.map((s, i) => {
                const Icon = s.icon;
                return (
                  <li
                    key={i}
                    className={`relative rounded-2xl border p-3 ${
                      s.state === "done"
                        ? "border-emerald-500/40 bg-emerald-500/10"
                        : s.state === "rejected"
                          ? "border-red-500/40 bg-red-500/10"
                          : "border-border bg-muted/30"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-xl ${
                          s.state === "done"
                            ? "bg-emerald-500 text-white"
                            : s.state === "rejected"
                              ? "bg-red-500 text-white"
                              : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {s.state === "done" ? <CheckCircle2 className="size-4" /> : <Icon className="size-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className={`truncate text-xs font-bold ${s.state === "pending" ? "text-muted-foreground" : ""}`}>{s.label}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {s.date ? formatDate(s.date, lang) : s.state === "pending" ? t("pd.stagePending") : "—"}
                        </p>
                      </div>
                    </div>
                    {i < stages.length - 1 ? (
                      <span className="absolute -end-2 top-1/2 hidden h-px w-2 -translate-y-1/2 bg-border sm:block" aria-hidden />
                    ) : null}
                  </li>
                );
              })}
            </ol>

            {kase.status === "PENDING_REVIEW" || kase.status === "CHANGES_REQUESTED" ? (
              <p className="mt-4 flex items-start gap-2 rounded-2xl border border-primary/20 bg-primary-soft/50 p-3 text-xs leading-relaxed">
                <Info className="mt-0.5 size-4 shrink-0 text-primary" />
                {t("pd.trackerPendingDesc")}
              </p>
            ) : null}
          </section>

          {/* Funding */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <HandCoins className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("pd.fundingTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("pd.raisedOf", { raised: formatDZD(kase.raisedAmount, lang), target: formatDZD(goal, lang) })}</p>
              </div>
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <p className="text-2xl font-extrabold tabular-nums text-primary sm:text-3xl">{formatDZD(kase.raisedAmount, lang)}</p>
              <p className="pb-1 text-sm font-extrabold tabular-nums text-muted-foreground">{pct}%</p>
            </div>
            <Progress value={pct} className="mt-2 h-3" shimmer />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{t("pd.donorsCount", { count: paidDonors })}</span>
              <span className="font-bold text-foreground">{formatDZD(remaining, lang)}</span>
            </div>

            <dl className="mt-4 grid gap-2 border-t border-border/70 pt-4 text-xs sm:grid-cols-2">
              <div className="flex justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">{t("pd.requestedTarget")}</dt>
                <dd className="font-bold tabular-nums">{formatDZD(kase.targetAmount, lang)}</dd>
              </div>
              <div className="flex justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2">
                <dt className="text-muted-foreground">{t("pd.verifiedTarget")}</dt>
                <dd className="font-bold tabular-nums text-primary">
                  {kase.verifiedTargetAmount != null ? formatDZD(kase.verifiedTargetAmount, lang) : "—"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Payouts */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                <Wallet className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("pd.payoutTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("pd.payoutDesc")}</p>
              </div>
            </div>

            {payoutRows.length === 0 ? (
              <div className="mt-4 space-y-2">
                {funded ? (
                  <p className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-4 shrink-0" />
                    {t("pd.payoutReady")}
                  </p>
                ) : null}
                <p className="rounded-2xl border border-dashed border-border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                  {t("pd.payoutEmpty")}
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {payoutRows.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid size-9 place-items-center rounded-xl ${
                          p.status === "PAID" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {p.status === "PAID" ? <CheckCircle2 className="size-4" /> : <CircleDashed className="size-4" />}
                      </span>
                      <div>
                        <p className="text-sm font-extrabold tabular-nums">{formatDZD(p.amount, lang)}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {p.method}
                          {p.reference ? ` · ${p.reference}` : ""} · {formatDate(p.paidAt ?? p.createdAt, lang)}
                        </p>
                      </div>
                    </div>
                    <Badge variant={p.status === "PAID" ? "success" : "warning"}>{t(PAYOUT_STATUS_KEY[p.status])}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Encouragements */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
                <MessageCircleHeart className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("pd.encouragementsTitle")}</h2>
              </div>
            </div>

            {msgs.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                {t("pd.encouragementsEmpty")}
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {msgs.map((m) => (
                  <li key={m.id} className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold">
                        <HeartHandshake className="size-3.5 text-rose-500" />
                        {m.isAnonymous || !m.displayName ? t("common.anonymous") : m.displayName}
                      </p>
                      <span className="text-[10px] text-muted-foreground">{formatDate(m.createdAt, lang)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{m.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recovery updates */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
                <PartyPopper className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("pd.updatesTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("pd.updatesDesc")}</p>
              </div>
            </div>

            {isPublic ? (
              <div className="mt-4">
                <RecoveryUpdateForm caseId={kase.id} />
              </div>
            ) : null}

            {updates.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                {t("pd.updatesEmpty")}
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {updates.map((u) => (
                  <li key={u.id} className="overflow-hidden rounded-2xl border border-border/70 bg-muted/30">
                    {u.mediaUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={u.mediaUrl} alt={u.title} className="max-h-64 w-full object-cover" />
                    ) : null}
                    <div className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-extrabold">{u.title}</p>
                        <span className="text-[10px] text-muted-foreground">{formatDate(u.createdAt, lang)}</span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{u.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ───────────── RIGHT ───────────── */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Case summary */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">{t("pd.currentCase")}</h2>
              <Badge variant={kase.status === "ACTIVE" || kase.status === "COMPLETED" ? "success" : kase.status === "REJECTED" ? "danger" : kase.status === "CHANGES_REQUESTED" ? "warning" : "info"}>
                {t(`status.${kase.status}` as TranslationKey)}
              </Badge>
            </div>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <FileHeart className="size-3.5 shrink-0 text-muted-foreground" />
                <dt className="sr-only">{t("wizard.patientName")}</dt>
                <dd className="font-bold">{kase.patientName}</dd>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                <dt className="sr-only">{t("wizard.wilaya")}</dt>
                <dd>{wilayaName(kase.wilayaCode, lang)} · {kase.age} {t("common.years")}</dd>
              </div>
              <div className="flex items-center gap-2">
                <Stethoscope className="size-3.5 shrink-0 text-muted-foreground" />
                <dt className="sr-only">{t("wizard.specialty")}</dt>
                <dd>{t(specialtyKey)}</dd>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                <dt className="sr-only">{t("wizard.hospital")}</dt>
                <dd>{kase.hospital}</dd>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="size-3.5 shrink-0 text-muted-foreground" />
                <dt className="sr-only">{t("wizard.urgency")}</dt>
                <dd>{t(urgencyKey)} · {t("common.total")} {formatDZD(goal, lang)}</dd>
              </div>
            </dl>
          </section>

          {/* Admin note */}
          {kase.adminNote ? (
            <section className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold">
                <PencilLine className="size-4 text-amber-600 dark:text-amber-400" />
                {t("pd.adminNoteTitle")}
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{kase.adminNote}</p>
            </section>
          ) : null}

          {/* Documents */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">{t("pd.addDocsTitle")}</h2>
              <Badge variant="muted">{t("pd.docCount", { count: mediaCount })}</Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{t("pd.addDocsDesc")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {canEdit ? <AddDocument caseId={kase.id} /> : null}
              {canEdit ? (
                <Button asChild size="sm" variant="ghost">
                  <Link href="/dashboard/patient/wizard">
                    <Upload className="size-3.5" />
                    {t("wizard.step3")}
                  </Link>
                </Button>
              ) : null}
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
              {t("pd.privacyNote")}
            </p>
          </section>

          {/* CTA */}
          {isPublic ? (
            <Button asChild className="w-full" size="lg">
              <Link href={`/patients/${kase.id}`}>
                <ArrowUpRight className="size-4" />
                {t("pd.viewPublicPage")}
              </Link>
            </Button>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
