import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  HandHeart,
  Heart,
  Landmark,
  MapPin,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { getDb } from "@/db";
import { payments, savedCases, users } from "@/db/schema";
import { getCaseDetail, caseGoal, doctorCostSum, listPublicCases, progressPercent, remainingAmount } from "@/lib/cases";
import { getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { PAYMENT_METHOD_LABELS, SPECIALTIES, URGENCIES, specialtyMeta, type PaymentMethod } from "@/lib/catalog";
import { formatDZD, formatDate, formatNumber, progressPercent as pct } from "@/lib/format";
import { wilayaName } from "@/lib/wilayas";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PatientGallery, type GalleryItem } from "@/components/patient-gallery";
import { DonorWall, type WallEntry } from "@/components/donor-wall";
import { CaseActions } from "@/components/case-actions";
import { PatientCard } from "@/components/patient-card";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ donate?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const detail = await getCaseDetail(id).catch(() => null);
  if (!detail || (detail.caseRow.status !== "ACTIVE" && detail.caseRow.status !== "COMPLETED")) {
    return { title: "El-Khair DZ" };
  }
  const c = detail.caseRow;
  return {
    title: `${c.patientName} — ${c.code}`,
    description: c.summary.slice(0, 160),
  };
}

const METHOD_ICON: Record<PaymentMethod, typeof CreditCard> = {
  CIB: CreditCard,
  EDAHABIA: Wallet,
  BARIDIMOB: Smartphone,
  CCP: Landmark,
};

export default async function PatientDetailPage({ params, searchParams }: Params) {
  const { id } = await params;
  const sp = await searchParams;
  const [detail, user, { t, lang }] = await Promise.all([getCaseDetail(id), getCurrentUser(), getI18n()]);
  if (!detail) notFound();

  const { caseRow: c, media, messages: msgs, updates } = detail;
  const isOwner = !!user && user.id === c.ownerId;
  const isAdmin = user?.role === "ADMIN";
  const publiclyVisible = c.status === "ACTIVE" || c.status === "COMPLETED";
  if (!publiclyVisible && !isOwner && !isAdmin) notFound();

  const db = await getDb();
  const [donations, savedRows, activeAll] = await Promise.all([
    db
      .select({
        id: payments.id,
        amount: payments.amount,
        isAnonymous: payments.isAnonymous,
        createdAt: payments.paidAt,
        donorName: users.fullName,
      })
      .from(payments)
      .innerJoin(users, eq(payments.donorId, users.id))
      .where(and(eq(payments.patientId, c.id), eq(payments.mode, "DIRECT"), eq(payments.status, "PAID")))
      .orderBy(desc(payments.paidAt))
      .limit(40),
    user
      ? db
          .select({ id: savedCases.id })
          .from(savedCases)
          .where(and(eq(savedCases.donorId, user.id), eq(savedCases.caseId, c.id)))
          .limit(1)
      : Promise.resolve([]),
    listPublicCases({ statuses: ["ACTIVE"], sort: "urgent" }),
  ]);

  const related = activeAll.filter((x) => x.id !== c.id).slice(0, 3);

  const goal = caseGoal(c);
  const percent = pct(c.raisedAmount, goal);
  const remaining = remainingAmount(c.raisedAmount, goal);
  const completed = c.status === "COMPLETED";
  const meta = specialtyMeta(c.specialty);
  const SpecialtyIcon = meta.icon;
  const urgencyMeta = URGENCIES.find((u) => u.value === c.urgency) ?? URGENCIES[2];
  const costItems = c.costItems ?? [];
  const costSum = doctorCostSum(costItems);
  const verifiedDate = c.activatedAt ?? c.updatedAt;

  const galleryItems: GalleryItem[] = media.map((m) => ({
    id: m.id,
    kind: m.kind,
    url: m.url,
    caption: m.caption,
    blurred: m.blurred,
    redacted: m.redacted,
  }));

  const entries: WallEntry[] = [
    ...donations.map((d) => ({
      id: `d-${d.id}`,
      kind: "donation" as const,
      name: d.isAnonymous ? "" : (d.donorName ?? ""),
      amount: d.amount,
      createdAt: (d.createdAt ?? new Date()).toISOString(),
      isAnonymous: d.isAnonymous,
    })),
    ...msgs.map((m) => ({
      id: `m-${m.id}`,
      kind: "message" as const,
      name: m.isAnonymous ? "" : (m.displayName ?? ""),
      body: m.body,
      createdAt: m.createdAt.toISOString(),
      isAnonymous: m.isAnonymous,
    })),
  ]
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, 80);

  const urgencyDesc = t(`urgency.${c.urgency}.desc` as "urgency.HIGH.desc");

  return (
    <div className="container-page pb-10 pt-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground transition-colors hover:text-primary">
        <ArrowLeft className="size-4 rtl:rotate-180" />
        {t("patient.backToStore")}
      </Link>

      {!publiclyVisible ? (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-extrabold text-amber-800 dark:text-amber-300">
                {isAdmin && !isOwner ? t("patient.previewAdmin") : t("patient.previewOwner")}
              </p>
              <p className="mt-0.5 text-xs text-amber-800/80 dark:text-amber-200/80">
                {t("patient.currentlyPending", { status: t(`status.${c.status}` as "status.ACTIVE") })}
              </p>
            </div>
          </div>
          {isAdmin && !isOwner ? (
            <Button asChild size="sm" variant="outline" className="bg-white/70">
              <Link href={`/dashboard/admin/cases/${c.id}`}>
                <ShieldCheck className="size-4" /> {t("patient.goToReview")}
              </Link>
            </Button>
          ) : isOwner ? (
            <Button asChild size="sm" variant="outline" className="bg-white/70">
              <Link href="/dashboard/patient">
                <UserRound className="size-4" /> {t("patient.goToDashboard")}
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {completed ? (
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-sky-500/40 bg-sky-500/10 p-4 text-sm font-semibold text-sky-800 dark:text-sky-300">
          <BadgeCheck className="size-5 shrink-0" />
          {t("patient.completedBanner")}
        </div>
      ) : null}

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* ───────────── Main column ───────────── */}
        <div className="space-y-6 lg:col-span-7">
          <PatientGallery items={galleryItems} patientName={c.patientName} />

          {/* Story */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className={cn("grid size-10 place-items-center rounded-2xl bg-gradient-to-br text-white", meta.gradient)}>
                <SpecialtyIcon className="size-5" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold leading-tight">{t("patient.storyTitle")}</h2>
                <p className="text-xs text-muted-foreground">
                  {lang === "ar" ? meta.ar : meta.fr} · {wilayaName(c.wilayaCode, lang)}
                </p>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-foreground/90">{c.summary}</p>

            <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {[
                { icon: UserRound, label: t("patient.age"), value: `${c.age} ${lang === "ar" ? "سنة" : "ans"}` },
                { icon: Heart, label: t("patient.gender"), value: c.gender === "F" ? t("patient.genderF") : t("patient.genderM") },
                { icon: MapPin, label: t("patient.wilaya"), value: wilayaName(c.wilayaCode, lang) },
                { icon: Building2, label: t("patient.hospital"), value: c.hospital, wide: true },
              ].map((row) => (
                <div key={row.label} className={cn("rounded-2xl border border-border/70 bg-muted/40 p-3", row.wide && "col-span-2 sm:col-span-2")}>
                  <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    <row.icon className="size-3.5 text-primary" /> {row.label}
                  </dt>
                  <dd className="mt-1 text-sm font-bold">{row.value}</dd>
                </div>
              ))}
              {c.relation ? (
                <div className="rounded-2xl border border-border/70 bg-muted/40 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t("patient.relation")}</dt>
                  <dd className="mt-1 text-sm font-bold">{c.relation}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          {/* Evaluation + cost breakdown */}
          <section className="relative overflow-hidden rounded-3xl border border-gold/35 bg-gradient-to-br from-card via-card to-gold-soft/40 p-5 shadow-soft sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-2xl bg-gold-soft text-amber-700 dark:text-amber-300">
                  <ShieldCheck className="size-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold leading-tight">{t("patient.evaluationTitle")}</h2>
                  <p className="text-xs text-muted-foreground">{t("patient.verifiedBy")}</p>
                </div>
              </div>
              <div className="stamp-round hidden shrink-0 sm:flex">
                <BadgeCheck className="size-5" />
                <span className="px-1">{t("patient.stampVerified")}</span>
                <span className="text-[9px] font-semibold normal-case opacity-80">{t("patient.stampDate", { date: formatDate(verifiedDate, lang) })}</span>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-border/70 bg-card/80 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t("patient.evaluationSummary")}</p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">
                {c.adminEvaluation?.trim() || t("checkout.simNote")}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                  <BadgeCheck className="size-4" />
                  {t("patient.verifiedOn", { date: formatDate(verifiedDate, lang) })}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t("patient.costBreakdown")}</p>
              <div className="mt-2 overflow-hidden rounded-2xl border border-border/70 bg-card">
                <table className="w-full text-sm">
                  <tbody>
                    {costItems.length > 0 ? (
                      costItems.map((item, i) => (
                        <tr key={`${item.labelFr}-${i}`} className="border-b border-border/60 last:border-0">
                          <td className="px-4 py-2.5 font-semibold">{lang === "ar" ? item.labelAr || item.labelFr : item.labelFr}</td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-end font-bold tabular-nums">{formatDZD(item.amount, lang)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-b border-border/60">
                        <td className="px-4 py-2.5 font-semibold">{t("patient.totalGoal")}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-end font-bold tabular-nums">{formatDZD(goal, lang)}</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-primary-soft/60">
                      <td className="px-4 py-3 text-sm font-extrabold text-primary">{t("patient.totalGoal")}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-end text-base font-extrabold tabular-nums text-primary">{formatDZD(goal, lang)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {c.targetAmount !== goal ? (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {t("patient.requestedGoal")} : <span className="font-semibold tabular-nums">{formatDZD(c.targetAmount, lang)}</span>
                  {costSum > 0 ? (
                    <>
                      {" · "}
                      {t("patient.costTotal")} : <span className="font-semibold tabular-nums">{formatDZD(costSum, lang)}</span>
                    </>
                  ) : null}
                </p>
              ) : null}
            </div>
          </section>

          {/* Updates */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                <Sparkles className="size-5" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold leading-tight">{t("patient.updatesTitle")}</h2>
                <p className="text-xs text-muted-foreground">{t("how.step5Desc")}</p>
              </div>
            </div>
            {updates.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                {t("patient.updatesEmpty")}
              </p>
            ) : (
              <ol className="relative mt-5 space-y-5 border-s-2 border-primary/20 ps-5">
                {updates.map((u) => (
                  <li key={u.id} className="relative">
                    <span className="absolute -start-[1.72rem] top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-4 ring-card">
                      <Heart className="size-2.5 fill-current" />
                    </span>
                    <p className="text-[11px] font-bold text-muted-foreground">{formatDate(u.createdAt, lang)}</p>
                    <h3 className="mt-0.5 text-sm font-extrabold">{u.title}</h3>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{u.body}</p>
                    {u.mediaUrl ? (
                      <div className="mt-2.5 overflow-hidden rounded-2xl border border-border/70">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u.mediaUrl} alt={u.title} className="max-h-72 w-full object-cover" loading="lazy" />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <DonorWall caseId={c.id} entries={entries} loggedIn={!!user} directCount={donations.length} />
        </div>

        {/* ───────────── Sidebar ───────────── */}
        <aside className="space-y-4 lg:col-span-5 lg:sticky lg:top-24">
          <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-lift sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r px-2.5 py-1 text-[11px] font-bold text-white", meta.gradient)}>
                <SpecialtyIcon className="size-3.5" />
                {lang === "ar" ? meta.ar : meta.fr}
              </span>
              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold", urgencyMeta.tone)}>
                <Clock3 className="size-3.5" />
                {t(`urgency.${c.urgency}` as "urgency.HIGH")}
              </span>
              <span dir="ltr" className="ms-auto font-mono text-[11px] font-bold text-muted-foreground">
                {c.code}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">{c.patientName}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <UserRound className="size-4 text-primary" />
                {c.age} {lang === "ar" ? "سنة" : "ans"} · {c.gender === "F" ? t("patient.genderF") : t("patient.genderM")}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4 text-primary" />
                {wilayaName(c.wilayaCode, lang)}
              </span>
            </p>

            <div className="mt-5 rounded-2xl border border-primary/20 bg-primary-soft/50 p-4">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-3xl font-extrabold leading-none tabular-nums text-primary">{percent}%</p>
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">{t("patient.fundedPercent", { percent })}</p>
                </div>
                <div className="text-end">
                  <p className="text-lg font-extrabold tabular-nums">{formatDZD(c.raisedAmount, lang)}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {t("card.target")} : {formatDZD(goal, lang)}
                  </p>
                </div>
              </div>
              <div className="relative mt-3 h-3 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn(
                    "h-full rounded-full bg-gradient-to-r transition-[width] duration-700",
                    completed || percent >= 100 ? "from-sky-500 to-blue-500" : "from-emerald-500 to-teal-500 progress-shine",
                  )}
                  style={{ width: `${Math.max(percent, percent > 0 ? 4 : 0)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {t("patient.raised")} : <span className="font-bold text-foreground tabular-nums">{formatNumber(c.raisedAmount)}</span>
                </span>
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  {t("patient.remaining")} : <span className="tabular-nums">{formatDZD(remaining, lang)}</span>
                </span>
              </div>
            </div>

            <div className="mt-4">
              <CaseActions
                caseId={c.id}
                caseCode={c.code}
                patientName={c.patientName}
                wilayaCode={c.wilayaCode}
                goal={goal}
                raised={c.raisedAmount}
                status={c.status}
                initialSaved={savedRows.length > 0}
                loggedIn={!!user}
                autoDonate={sp.donate === "1"}
              />
            </div>

            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-gold/35 bg-gold-soft/60 p-3.5">
              <div className="stamp-round !size-16 !text-[7px]">
                <BadgeCheck className="size-4" />
                <span>{t("card.verifiedStamp")}</span>
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-extrabold text-amber-900 dark:text-amber-200">
                  <ShieldCheck className="size-4" />
                  {t("card.verifiedStamp")}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-amber-900/75 dark:text-amber-100/75">
                  {t("patient.verifiedOn", { date: formatDate(verifiedDate, lang) })}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-amber-900/75 dark:text-amber-100/75">{t("patient.verifiedBy")}</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-1.5">
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => {
                const Icon = METHOD_ICON[m];
                return (
                  <div key={m} className="flex flex-col items-center gap-1 rounded-xl border border-border/70 bg-muted/40 px-1 py-2 text-center">
                    <Icon className="size-4 text-primary" />
                    <span className="text-[9px] font-bold leading-tight text-muted-foreground">{lang === "ar" ? PAYMENT_METHOD_LABELS[m].ar : PAYMENT_METHOD_LABELS[m].fr}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Urgency timeline */}
          <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              <CalendarClock className="size-4 text-primary" /> {t("patient.urgencyTimeline")}
            </p>
            <div className="mt-3 flex items-start gap-3">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl border", urgencyMeta.tone)}>
                <Clock3 className="size-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold">{t(`urgency.${c.urgency}` as "urgency.HIGH")}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{urgencyDesc}</p>
              </div>
            </div>
            <ol className="mt-4 space-y-2 text-xs">
              <li className="flex items-center gap-2 text-muted-foreground">
                <CheckCircle2 className="size-4 shrink-0 text-primary" />
                {t("how.step2Title")} — {formatDate(c.submittedAt, lang)}
              </li>
              <li className="flex items-center gap-2 text-muted-foreground">
                <CheckCircle2 className={cn("size-4 shrink-0", c.activatedAt ? "text-primary" : "text-muted-foreground/40")} />
                {t("how.step3Title")} — {c.activatedAt ? formatDate(c.activatedAt, lang) : "—"}
              </li>
              <li className="flex items-center gap-2 text-muted-foreground">
                <HandHeart className={cn("size-4 shrink-0", percent >= 100 ? "text-primary" : "text-muted-foreground/40")} />
                {t("how.step4Title")} — {percent}%
              </li>
              <li className="flex items-center gap-2 text-muted-foreground">
                <Receipt className={cn("size-4 shrink-0", completed ? "text-primary" : "text-muted-foreground/40")} />
                {t("how.step5Title")} — {completed && c.completedAt ? formatDate(c.completedAt, lang) : "—"}
              </li>
            </ol>
          </div>

          {/* Documents summary */}
          <div className="rounded-3xl border border-border/70 bg-secondary/40 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <FileText className="size-4 text-primary" /> {t("patient.documents")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {media.length > 0 ? (
                media.map((m) => (
                  <Badge key={m.id} variant="outline" className="bg-card">
                    {t(
                      (
                        {
                          PHOTO: "patient.photo",
                          PRESCRIPTION: "patient.prescription",
                          INVOICE: "patient.invoice",
                          LAB: "patient.lab",
                          EVALUATION: "patient.evaluationDoc",
                          RECOVERY: "patient.recoveryPhoto",
                        } as const
                      )[m.kind],
                    )}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">{t("common.none")}</span>
              )}
            </div>
            <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
              <Users className="mt-0.5 size-3.5 shrink-0 text-primary" />
              {t("patient.verifiedBy")}
            </p>
          </div>
        </aside>
      </div>

      {related.length > 0 ? (
        <section className="mt-14">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-xl font-extrabold sm:text-2xl">{t("patient.morePatients")}</h2>
            <Link href="/" className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
              {t("nav.store")}
              <ArrowRight className="size-4 rtl:rotate-180" />
            </Link>
          </div>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PatientCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
