"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, RotateCcw, Search, SlidersHorizontal, Sparkles, Star, X } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { SPECIALTIES } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { WILAYAS } from "@/lib/wilayas";

export type StoreFilterValues = {
  q: string;
  wilaya: string;
  specialty: string;
  min: string;
  max: string;
  quick: "" | "urgent" | "almost" | "new";
  sort: "" | "newest" | "progress" | "urgent" | "target";
};

export const EMPTY_FILTERS: StoreFilterValues = {
  q: "",
  wilaya: "",
  specialty: "",
  min: "",
  max: "",
  quick: "",
  sort: "",
};

const QUICKS: { value: "" | "urgent" | "almost" | "new"; key: "home.quickAll" | "home.quickUrgent" | "home.quickAlmost" | "home.quickNew"; icon?: typeof Flame }[] = [
  { value: "", key: "home.quickAll" },
  { value: "urgent", key: "home.quickUrgent", icon: Flame },
  { value: "almost", key: "home.quickAlmost", icon: Star },
  { value: "new", key: "home.quickNew", icon: Sparkles },
];

export function StoreFilters({
  tab,
  filters,
  resultCount,
}: {
  tab: "active" | "stories";
  filters: StoreFilterValues;
  resultCount: number;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState(filters.q);
  const [min, setMin] = useState(filters.min);
  const [max, setMax] = useState(filters.max);

  useEffect(() => setQ(filters.q), [filters.q]);
  useEffect(() => setMin(filters.min), [filters.min]);
  useEffect(() => setMax(filters.max), [filters.max]);

  function navigate(next: StoreFilterValues) {
    const sp = new URLSearchParams();
    if (tab === "stories") sp.set("tab", "stories");
    if (next.q.trim()) sp.set("q", next.q.trim());
    if (next.wilaya) sp.set("wilaya", next.wilaya);
    if (next.specialty) sp.set("specialty", next.specialty);
    if (next.min) sp.set("min", next.min);
    if (next.max) sp.set("max", next.max);
    if (next.quick) sp.set("quick", next.quick);
    if (next.sort) sp.set("sort", next.sort);
    const qs = sp.toString();
    router.push(qs ? `/?${qs}` : "/", { scroll: false });
  }

  const current: StoreFilterValues = { ...filters, q, min, max };
  const patch = (p: Partial<StoreFilterValues>) => navigate({ ...current, ...p });

  const hasActive =
    filters.q !== "" ||
    filters.wilaya !== "" ||
    filters.specialty !== "" ||
    filters.min !== "" ||
    filters.max !== "" ||
    filters.quick !== "" ||
    filters.sort !== "";

  return (
    <div className="rounded-3xl border border-border/70 bg-card/90 p-4 shadow-soft backdrop-blur-sm sm:p-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          patch({ q, min, max });
        }}
        className="grid gap-3 md:grid-cols-12"
      >
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("home.searchPlaceholder")}
            className="ps-9"
            aria-label={t("common.search")}
          />
          {q ? (
            <button
              type="button"
              aria-label={t("common.remove")}
              onClick={() => {
                setQ("");
                patch({ q: "", min, max });
              }}
              className="absolute end-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <div className="md:col-span-3">
          <Select
            aria-label={t("home.filterWilaya")}
            value={filters.wilaya}
            onChange={(e) => patch({ wilaya: e.target.value })}
          >
            <option value="">{t("home.allWilayas")}</option>
            {WILAYAS.map((w) => (
              <option key={w.code} value={String(w.code)}>
                {w.code} — {lang === "ar" ? w.ar : w.fr}
              </option>
            ))}
          </Select>
        </div>

        <div className="md:col-span-3">
          <Select
            aria-label={t("home.filterSpecialty")}
            value={filters.specialty}
            onChange={(e) => patch({ specialty: e.target.value })}
          >
            <option value="">{t("home.allSpecialties")}</option>
            {SPECIALTIES.map((s) => (
              <option key={s.value} value={s.value}>
                {lang === "ar" ? s.ar : s.fr}
              </option>
            ))}
          </Select>
        </div>

        <div className="md:col-span-2">
          <Select
            aria-label={t("home.sortBy")}
            value={filters.sort}
            onChange={(e) => patch({ sort: e.target.value as StoreFilterValues["sort"] })}
          >
            <option value="">{t("home.sortNewest")}</option>
            <option value="progress">{t("home.sortProgress")}</option>
            <option value="urgent">{t("home.sortUrgent")}</option>
            <option value="target">{t("home.sortTarget")}</option>
          </Select>
        </div>

        <div className="flex items-center gap-2 md:col-span-4">
          <span className="hidden items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-muted-foreground sm:inline-flex">
            <SlidersHorizontal className="size-3.5" />
            {t("home.filterBudget")}
          </span>
          <Input
            inputMode="numeric"
            value={min}
            onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, "").slice(0, 9))}
            placeholder={t("home.budgetMin")}
            aria-label={t("home.budgetMin")}
            className="h-10 tabular-nums"
          />
          <span className="text-muted-foreground">—</span>
          <Input
            inputMode="numeric"
            value={max}
            onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, "").slice(0, 9))}
            placeholder={t("home.budgetMax")}
            aria-label={t("home.budgetMax")}
            className="h-10 tabular-nums"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 md:col-span-6">
          {QUICKS.map((qc) => {
            const Icon = qc.icon;
            const active = filters.quick === qc.value;
            return (
              <button
                key={qc.value || "all"}
                type="button"
                onClick={() => patch({ quick: qc.value })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                  active
                    ? qc.value === "urgent"
                      ? "border-red-500 bg-red-500 text-white"
                      : "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
              >
                {Icon ? <Icon className="size-3.5" /> : null}
                {t(qc.key)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 md:col-span-6 md:justify-end">
          <p className="text-xs font-semibold text-muted-foreground">{t("home.resultsCount", { count: resultCount })}</p>
          {hasActive || q || min || max ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ("");
                setMin("");
                setMax("");
                navigate(EMPTY_FILTERS);
              }}
            >
              <RotateCcw className="size-3.5" />
              {t("home.filtersReset")}
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
