import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  HandHeart,
  HeartHandshake,
  MapPin,
  Receipt,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { listPublicCases, type StoreFilters as CaseQuery } from "@/lib/cases";
import { getPublicStats } from "@/lib/stats";
import { getPoolStats } from "@/lib/fund";
import { PLATFORM, SPECIALTIES } from "@/lib/catalog";
import { formatDZD, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/progress";
import { LogoMark } from "@/components/logo";
import { PatientCard } from "@/components/patient-card";
import { PoolCta } from "@/components/pool-cta";
import { StoreFilters, type StoreFilterValues } from "@/components/store-filters";
import { ZakatCalculator } from "@/components/checkout/zakat-calculator";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

function parseFilters(sp: SP): StoreFilterValues {
  const wilayaNum = Number(one(sp.wilaya));
  const wilaya = Number.isInteger(wilayaNum) && wilayaNum >= 1 && wilayaNum <= 58 ? String(wilayaNum) : "";
  const specialty = SPECIALTIES.some((s) => s.value === one(sp.specialty)) ? one(sp.specialty) : "";
  const minNum = Number(one(sp.min));
  const maxNum = Number(one(sp.max));
  const min = Number.isFinite(minNum) && minNum > 0 ? String(Math.floor(minNum)) : "";
  const max = Number.isFinite(maxNum) && maxNum > 0 ? String(Math.floor(maxNum)) : "";
  const quickRaw = one(sp.quick);
  const quick = quickRaw === "urgent" || quickRaw === "almost" || quickRaw === "new" ? quickRaw : "";
  const sortRaw = one(sp.sort);
  const sort = sortRaw === "newest" || sortRaw === "progress" || sortRaw === "urgent" || sortRaw === "target" ? sortRaw : "";
  return { q: one(sp.q).slice(0, 80), wilaya, specialty, min, max, quick, sort };
}

function hrefFor(tab: "active" | "stories", f: StoreFilterValues, overrides: Partial<StoreFilterValues> = {}): string {
  const next = { ...f, ...overrides };
  const sp = new URLSearchParams();
  if (tab === "stories") sp.set("tab", "stories");
  if (next.q) sp.set("q", next.q);
  if (next.wilaya) sp.set("wilaya", next.wilaya);
  if (next.specialty) sp.set("specialty", next.specialty);
  if (next.min) sp.set("min", next.min);
  if (next.max) sp.set("max", next.max);
  if (next.quick) sp.set("quick", next.quick);
  if (next.sort) sp.set("sort", next.sort);
  const qs = sp.toString();
  return qs ? `/?${qs}` : "/";
}

export default async function HomePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { t, lang } = await getI18n();
  const tab: "active" | "stories" = one(sp.tab) === "stories" ? "stories" : "active";
  const filters = parseFilters(sp);

  const query: CaseQuery = {
    statuses: tab === "stories" ? ["COMPLETED"] : ["ACTIVE"],
    q: filters.q || undefined,
    wilaya: filters.wilaya ? Number(filters.wilaya) : null,
    specialty: filters.specialty || null,
    min: filters.min ? Number(filters.min) : null,
    max: filters.max ? Number(filters.max) : null,
    quick: filters.quick,
    sort: filters.sort,
  };

  const [items, stats, pool] = await Promise.all([
    listPublicCases(query),
    getPublicStats(),
    getPoolStats(),
  ]);

  const hasFilters =
    filters.q !== "" || filters.wilaya !== "" || filters.specialty !== "" || filters.min !== "" || filters.max !== "" || filters.quick !== "" || filters.sort !== "";

  const trustItems = [
    { icon: ShieldCheck, title: t("home.trust1Title"), desc: t("home.trust1Desc") },
    { icon: Receipt, title: t("home.trust2Title"), desc: t("home.trust2Desc") },
    { icon: Wallet, title: t("home.trust3Title"), desc: t("home.trust3Desc") },
  ];

  const steps = [
    { icon: FileUp, title: t("how.step1Title"), desc: t("how.step1Desc") },
    { icon: ClipboardCheck, title: t("how.step2Title"), desc: t("how.step2Desc") },
    { icon: BadgeCheck, title: t("how.step3Title"), desc: t("how.step3Desc") },
    { icon: HandHeart, title: t("how.step4Title"), desc: t("how.step4Desc") },
    { icon: CheckCircle2, title: t("how.step5Title"), desc: t("how.step5Desc") },
  ];

  return (
    <>
      {/* ───────────── Hero ───────────── */}
      <section className="relative overflow-hidden bg-hero-mesh">
        <div className="pointer-events-none absolute -end-24 top-10 size-72 rounded-full bg-gold/10 blur-3xl" />
        <div className="container-page relative grid items-center gap-10 pb-14 pt-10 lg:grid-cols-12 lg:pb-20 lg:pt-16">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary">
              <ShieldCheck className="size-4" />
              {t("home.heroBadge")}
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              {t("home.heroTitle")} <span className="text-gradient-primary">{t("home.heroHighlight")}</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{t("home.heroSubtitle")}</p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <Button asChild size="lg" className="shadow-lift">
                <Link href="#store">
                  {t("home.heroCtaBrowse")}
                  <ArrowRight className="rtl:rotate-180" />
                </Link>
              </Button>
              <PoolCta size="lg" variant="gold" label={t("home.heroPoolCta")} autoOpen={one(sp.pool) === "1"} />
              <Button asChild size="lg" variant="outline">
                <Link href="/how-it-works">{t("home.heroCtaHow")}</Link>
              </Button>
            </div>
            <ul className="mt-7 grid gap-2 text-sm font-semibold text-muted-foreground sm:grid-cols-3">
              {trustItems.map((it) => (
                <li key={it.title} className="flex items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary">
                    <it.icon className="size-4" />
                  </span>
                  <span className="truncate">{it.title}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Trust card visual */}
          <div className="relative mx-auto w-full max-w-md lg:col-span-5">
            <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-gold/20 blur-2xl" />
            <div className="relative rounded-[1.75rem] border border-border/70 bg-card/95 p-4 shadow-lift backdrop-blur sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LogoMark size={34} />
                  <div>
                    <p className="text-sm font-extrabold leading-none">El-Khair DZ</p>
                    <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">منصة الخير</p>
                  </div>
                </div>
                <span className="stamp-verified">
                  <BadgeCheck className="size-3.5" />
                  {t("card.verifiedStamp")}
                </span>
              </div>

              <div className="relative mt-4 overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-emerald-800 p-4 text-white">
                <div className="absolute inset-0 bg-dots text-white/15" />
                <HeartHandshake className="absolute -bottom-4 -end-3 size-28 text-white/10" />
                <div className="relative">
                  <p className="font-mono text-[11px] font-bold tracking-wider text-emerald-100/90">EK-2026-0042</p>
                  <p className="mt-1 text-lg font-extrabold">{t("card.verifiedStamp")}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-1 text-[11px] font-bold backdrop-blur-sm">
                      <BadgeCheck className="size-3.5 text-amber-300" />
                      {t("card.photosDocs", { count: 6 })}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-1 text-[11px] font-bold backdrop-blur-sm">
                      <Receipt className="size-3.5 text-amber-300" />
                      EK-R-2026-00042
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 px-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-extrabold text-primary">{t("card.percent", { percent: 78 })}</span>
                  <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                    {formatDZD(117000, lang)} / {formatDZD(150000, lang)}
                  </span>
                </div>
                <Progress value={78} shimmer className="mt-2 h-2.5" />
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{t("card.target")} : {formatDZD(150000, lang)}</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    {t("card.remaining")} : {formatDZD(33000, lang)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-border/70 bg-muted/40 p-3">
                <div className="flex items-center gap-2">
                  <span className="grid size-9 place-items-center rounded-xl bg-gold-soft text-amber-700 dark:text-amber-300">
                    <ShieldCheck className="size-4.5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold">{t("home.trust1Title")}</p>
                    <p className="text-[10px] text-muted-foreground">{t("patient.verifiedBy")}</p>
                  </div>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-dashed border-gold/60 text-gold">
                  <BadgeCheck className="size-5" />
                </span>
              </div>
            </div>

            <div className="absolute -bottom-4 -start-3 hidden rotate-[-4deg] items-center gap-2 rounded-2xl border border-border/70 bg-card px-3 py-2 shadow-lift sm:flex">
              <span className="grid size-8 place-items-center rounded-xl bg-primary-soft text-primary">
                <HandHeart className="size-4" />
              </span>
              <span className="text-sm font-extrabold tabular-nums text-primary">+5,000 {lang === "ar" ? "دج" : "DA"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── Stats strip ───────────── */}
      <section className="container-page -mt-2">
        <div className="grid grid-cols-2 gap-3 rounded-3xl border border-border/70 bg-card p-4 shadow-lift sm:p-5 lg:grid-cols-4">
          {[
            { icon: HeartHandshake, value: formatNumber(stats.activeCases), label: t("home.statActiveCases"), tone: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" },
            { icon: Wallet, value: formatDZD(stats.totalRaised, lang), label: t("home.statRaised"), tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
            { icon: Users, value: formatNumber(stats.donors), label: t("home.statDonors"), tone: "bg-sky-500/12 text-sky-600 dark:text-sky-400" },
            { icon: MapPin, value: formatNumber(stats.wilayas), label: t("home.statWilayas"), tone: "bg-violet-500/12 text-violet-600 dark:text-violet-400" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 rounded-2xl px-1 py-1">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", s.tone)}>
                <s.icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold tabular-nums sm:text-xl">{s.value}</p>
                <p className="truncate text-[11px] font-semibold text-muted-foreground sm:text-xs">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ───────────── Specialty categories ───────────── */}
      <section className="container-page mt-12">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-xl font-extrabold sm:text-2xl">{t("home.allSpecialties")}</h2>
          <Link href="/how-it-works" className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
            {t("common.learnMore")}
            <ArrowRight className="size-4 rtl:rotate-180" />
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {SPECIALTIES.map((s) => {
            const Icon = s.icon;
            const active = filters.specialty === s.value;
            return (
              <Link
                key={s.value}
                href={hrefFor(tab, filters, { specialty: active ? "" : s.value })}
                scroll={false}
                className={cn(
                  "group flex flex-col items-center gap-2 rounded-2xl border bg-card p-4 text-center shadow-soft card-hover",
                  active ? "border-primary ring-2 ring-primary/25" : "border-border/70",
                )}
              >
                <span className={cn("grid size-11 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-sm transition-transform group-hover:scale-110", s.gradient)}>
                  <Icon className="size-5" />
                </span>
                <span className="text-[13px] font-bold leading-tight">{lang === "ar" ? s.ar : s.fr}</span>
                <span className="hidden text-[10px] leading-snug text-muted-foreground sm:block">{lang === "ar" ? s.descAr : s.descFr}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ───────────── Store ───────────── */}
      <section id="store" className="container-page mt-14 scroll-mt-24">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t("home.storeTitle")}</h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground sm:text-base">
              {tab === "stories" ? t("home.storiesSubtitle") : t("home.storeSubtitle")}
            </p>
          </div>
          <div className="inline-flex w-fit rounded-2xl border border-border/70 bg-card p-1 shadow-soft">
            <Link
              href={hrefFor("active", filters)}
              scroll={false}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-bold transition-colors",
                tab === "active" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t("home.tabActive")}
            </Link>
            <Link
              href={hrefFor("stories", filters)}
              scroll={false}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-bold transition-colors",
                tab === "stories" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t("home.tabStories")}
            </Link>
          </div>
        </div>

        <div className="mt-5">
          <StoreFilters tab={tab} filters={filters} resultCount={items.length} />
        </div>

        {items.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={hasFilters ? <HeartHandshake className="size-6" /> : <FileUp className="size-6" />}
              title={hasFilters ? t("home.noResults") : tab === "stories" ? t("home.storiesEmpty") : t("home.emptyStore")}
              description={hasFilters ? t("home.noResultsDesc") : tab === "stories" ? undefined : t("home.emptyStoreDesc")}
              action={
                hasFilters ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={tab === "stories" ? "/?tab=stories" : "/"}>{t("home.filtersReset")}</Link>
                  </Button>
                ) : tab === "active" ? (
                  <PoolCta size="sm" variant="gold" label={t("home.poolBannerCta")} />
                ) : null
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <PatientCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* ───────────── Pool banner ───────────── */}
      <section className="container-page mt-16">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-6 text-white shadow-lift sm:p-8 lg:p-10">
          <div className="absolute inset-0 bg-dots text-white/10" />
          <div className="pointer-events-none absolute -end-16 -top-16 size-64 rounded-full bg-gold/20 blur-3xl" />
          <div className="relative grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-amber-200 backdrop-blur-sm">
                <HeartHandshake className="size-3.5" /> {t("nav.pool")}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">{t("home.poolBannerTitle")}</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-emerald-50/90 sm:text-base">{t("home.poolBannerDesc")}</p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <PoolCta size="lg" variant="gold" label={t("home.poolBannerCta")} />
                <PoolCta
                  size="lg"
                  variant="outline"
                  icon="sparkles"
                  label={t("home.poolBannerSim")}
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
              <div className="rounded-2xl bg-white/12 p-4 backdrop-blur-sm sm:col-span-3 lg:col-span-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-100/80">{t("checkout.poolBalanceLabel")}</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-200 sm:text-3xl">{formatDZD(pool.balance, lang)}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:col-span-3 sm:grid-cols-3 lg:col-span-1">
                <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-100/75">{t("home.statRaised")}</p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums">{formatDZD(pool.total, lang)}</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-100/75">{t("home.statDonors")}</p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums">{formatNumber(pool.contributors)}</p>
                </div>
                <div className="hidden rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm sm:block">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-100/75">{t("checkout.simTotal")}</p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums">{formatDZD(pool.distributed, lang)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── How it works ───────────── */}
      <section className="container-page mt-16">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t("home.howTitle")}</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t("home.howSubtitle")}</p>
        </div>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex flex-col rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary/12 text-primary">
                  <s.icon className="size-5" />
                </span>
                <span className="font-mono text-2xl font-extrabold text-primary/20">0{i + 1}</span>
              </div>
              <h3 className="mt-3 text-sm font-extrabold leading-snug">{s.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{s.desc}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {trustItems.map((it) => (
            <div key={it.title} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-secondary/40 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold-soft text-amber-700 dark:text-amber-300">
                <it.icon className="size-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold">{it.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{it.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ───────────── Zakat ───────────── */}
      <section id="zakat" className="mt-16 scroll-mt-24 border-y border-border/60 bg-secondary/40 py-14">
        <div className="container-page">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold-soft px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                {t("checkout.zakatBadge")} · 2.5%
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{t("zakat.title")}</h2>
              <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground sm:text-base">{t("zakat.subtitle")}</p>
            </div>
            <span className="hidden items-center gap-2 text-xs font-semibold text-muted-foreground sm:flex">
              <ShieldCheck className="size-4 text-primary" />
              {t("zakat.urgentPoolNote")}
            </span>
          </div>
          <ZakatCalculator />
        </div>
      </section>

      {/* ───────────── Join CTA ───────────── */}
      <section className="container-page mt-16">
        <div className="overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-primary-soft via-card to-gold-soft/60 p-6 sm:p-8">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t("home.joinTitle")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{t("home.joinDesc")}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              <Link
                href="/register"
                className="group flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-soft card-hover"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                  <HeartHandshake className="size-6" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-extrabold">{t("home.joinDonor")}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{t("auth.donorTypeDesc")}</span>
                </span>
                <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
              </Link>
              <Link
                href="/register?type=PATIENT"
                className="group flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-soft card-hover"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white">
                  <HandHeart className="size-6" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-extrabold">{t("home.joinPatient")}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{t("auth.patientTypeDesc")}</span>
                </span>
                <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
