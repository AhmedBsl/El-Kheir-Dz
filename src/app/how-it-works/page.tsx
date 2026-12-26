import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  EyeOff,
  HandHeart,
  HelpCircle,
  Receipt,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { BENCHMARKS } from "@/lib/benchmarks";
import { HowFlow } from "@/components/how-flow";
import { BenchmarkDirectory } from "@/components/benchmark-directory";
import { PoolCta } from "@/components/pool-cta";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Comment ça marche — Vérification & transparence",
  description:
    "Découvrez le modèle de vérification médicale et de distribution transparente en dinars d'El-Khair DZ, et comparez avec les grandes plateformes caritatives arabes et mondiales.",
};

export const dynamic = "force-dynamic";

export default async function HowItWorksPage() {
  const { t } = await getI18n();

  const pillars = [
    { icon: EyeOff, title: t("how.pillar1Title"), desc: t("how.pillar1Desc"), tone: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" },
    { icon: Receipt, title: t("how.pillar2Title"), desc: t("how.pillar2Desc"), tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
    { icon: HandHeart, title: t("how.pillar3Title"), desc: t("how.pillar3Desc"), tone: "bg-rose-500/12 text-rose-600 dark:text-rose-400" },
    { icon: Wallet, title: t("how.pillar4Title"), desc: t("how.pillar4Desc"), tone: "bg-sky-500/12 text-sky-600 dark:text-sky-400" },
  ];

  const faqs = [
    { q: t("how.faq1Q"), a: t("how.faq1A") },
    { q: t("how.faq2Q"), a: t("how.faq2A") },
    { q: t("how.faq3Q"), a: t("how.faq3A") },
    { q: t("how.faq4Q"), a: t("how.faq4A") },
  ];

  return (
    <div className="pb-4">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60 bg-hero-mesh">
        <div className="container-page py-12 text-center sm:py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary">
            <ShieldCheck className="size-4" />
            {t("home.heroBadge")}
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {t("how.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{t("how.subtitle")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/">{t("how.ctaBrowse")}</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="#compare">
                {t("how.compareTitle")}
                <ArrowRight className="size-4 rtl:rotate-180" />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="#faq">
                <HelpCircle className="size-4" />
                {t("how.faqTitle")}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Interactive flow */}
      <section className="container-page mt-10">
        <HowFlow />
      </section>

      {/* Pillars */}
      <section className="container-page mt-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p, i) => (
            <div key={p.title} className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
              <span className="absolute end-4 top-3 font-mono text-3xl font-extrabold text-primary/10">0{i + 1}</span>
              <span className={cn("grid size-11 place-items-center rounded-2xl", p.tone)}>
                <p.icon className="size-5" />
              </span>
              <h3 className="mt-3 text-sm font-extrabold leading-snug">{p.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Comparison directory */}
      <section id="compare" className="mt-16 scroll-mt-24 border-y border-border/60 bg-secondary/40 py-14">
        <div className="container-page">
          <div className="mb-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold-soft px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
              <BadgeCheck className="size-3.5" />
              {t("how.compareAll")} · {BENCHMARKS.length}
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{t("how.compareTitle")}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t("how.compareSubtitle")}</p>
          </div>
          <BenchmarkDirectory items={BENCHMARKS} />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="container-page mt-14 scroll-mt-24">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">{t("how.faqTitle")}</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-border/70 bg-card px-5 py-4 shadow-soft open:border-primary/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold sm:text-base [&::-webkit-details-marker]:hidden">
                  <span className="flex items-start gap-2.5">
                    <HelpCircle className="mt-0.5 size-4.5 shrink-0 text-primary" />
                    {f.q}
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 ps-7 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page mt-14">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-6 text-white shadow-lift sm:p-10">
          <div className="absolute inset-0 bg-dots text-white/10" />
          <div className="relative flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">{t("how.ctaTitle")}</h2>
              <p className="mt-2 max-w-xl text-sm text-emerald-50/90 sm:text-base">{t("how.ctaDesc")}</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button asChild size="lg" className="bg-white text-emerald-800 hover:bg-emerald-50">
                <Link href="/">{t("how.ctaBrowse")}</Link>
              </Button>
              <PoolCta size="lg" variant="gold" label={t("home.poolBannerCta")} />
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                <Link href="/download">
                  <Smartphone className="size-4" />
                  {t("how.ctaDownload")}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
