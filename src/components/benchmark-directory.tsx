"use client";

import { useMemo, useState } from "react";
import {
  BadgeCheck,
  Building2,
  CircleDollarSign,
  ExternalLink,
  Globe2,
  Search,
  ShieldCheck,
  Target,
  X,
} from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Input } from "@/components/ui/field";
import type { Benchmark } from "@/lib/benchmarks";
import { cn } from "@/lib/utils";

type RegionTab = "ALL" | "ARAB" | "GLOBAL";

export function BenchmarkDirectory({ items }: { items: Benchmark[] }) {
  const { t, lang } = useI18n();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<RegionTab>("ALL");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((b) => {
      if (region === "ARAB" && b.region !== "ARAB") return false;
      if (region === "GLOBAL" && b.region !== "GLOBAL") return false;
      if (!needle) return true;
      return [b.nameFr, b.nameAr, b.countryFr, b.countryAr, b.focusFr, b.focusAr, b.modelFr, b.modelAr, b.verifyFr, b.verifyAr, b.feesFr, b.feesAr]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [items, q, region]);

  const tabs: { value: RegionTab; label: string }[] = [
    { value: "ALL", label: t("how.compareAll") },
    { value: "ARAB", label: t("how.compareArab") },
    { value: "GLOBAL", label: t("how.compareGlobal") },
  ];

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("how.compareSearchPh")}
            className="h-11 ps-9"
            aria-label={t("common.search")}
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label={t("common.remove")}
              className="absolute end-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl border border-border/70 bg-card p-1 shadow-soft">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setRegion(tab.value)}
                className={cn(
                  "rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm",
                  region === tab.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-bold text-muted-foreground">
            {t("how.compareCount", { count: filtered.length })}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-border bg-card/60 px-6 py-12 text-center text-sm text-muted-foreground">
          {t("how.compareEmpty")}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((b) => {
            const name = lang === "ar" ? b.nameAr : b.nameFr;
            const country = lang === "ar" ? b.countryAr : b.countryFr;
            const focus = lang === "ar" ? b.focusAr : b.focusFr;
            const model = lang === "ar" ? b.modelAr : b.modelFr;
            const verify = lang === "ar" ? b.verifyAr : b.verifyFr;
            const fees = lang === "ar" ? b.feesAr : b.feesFr;
            return (
              <article
                key={b.id}
                className={cn(
                  "flex flex-col rounded-3xl border p-5 shadow-soft transition-shadow hover:shadow-lift",
                  b.ours ? "border-primary/50 bg-primary-soft/40 ring-2 ring-primary/15" : "border-border/70 bg-card",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-2xl text-white",
                        b.region === "DZ" ? "bg-gradient-to-br from-emerald-500 to-teal-600" : b.region === "ARAB" ? "bg-gradient-to-br from-amber-500 to-orange-500" : "bg-gradient-to-br from-sky-500 to-blue-600",
                      )}
                    >
                      {b.region === "GLOBAL" ? <Globe2 className="size-5" /> : <Building2 className="size-5" />}
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold leading-snug">{name}</h3>
                      <p className="mt-0.5 text-[11px] font-semibold text-muted-foreground">{country}</p>
                    </div>
                  </div>
                  {b.ours ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                      <BadgeCheck className="size-3" /> {t("how.oursTag")}
                    </span>
                  ) : (
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold", b.region === "ARAB" ? "bg-amber-500/12 text-amber-700 dark:text-amber-300" : "bg-sky-500/12 text-sky-700 dark:text-sky-300")}>
                      {b.region === "ARAB" ? t("how.compareArab") : t("how.compareGlobal")}
                    </span>
                  )}
                </div>

                <dl className="mt-4 flex-1 space-y-2.5 text-xs leading-relaxed">
                  <div className="flex gap-2">
                    <Target className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <div>
                      <dt className="font-bold text-foreground">{t("how.colFocus")}</dt>
                      <dd className="text-muted-foreground">{focus}</dd>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <CircleDollarSign className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <div>
                      <dt className="font-bold text-foreground">{t("how.colModel")}</dt>
                      <dd className="text-muted-foreground">{model}</dd>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <div>
                      <dt className="font-bold text-foreground">{t("how.colVerification")}</dt>
                      <dd className="text-muted-foreground">{verify}</dd>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <BadgeCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <div>
                      <dt className="font-bold text-foreground">{t("how.colFees")}</dt>
                      <dd className="text-muted-foreground">{fees}</dd>
                    </div>
                  </div>
                </dl>

                <div className="mt-4 border-t border-border/60 pt-3">
                  {b.url ? (
                    <a
                      href={b.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                    >
                      {t("how.visit")} · {new URL(b.url).hostname.replace(/^www\./, "")}
                      <ExternalLink className="size-3.5" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                      <BadgeCheck className="size-4" />
                      El-Khair DZ
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
