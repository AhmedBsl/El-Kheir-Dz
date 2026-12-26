"use client";

import { useMemo, useState } from "react";
import { Calculator, Coins, HandHeart, Info, RotateCcw, Scale } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { useCheckout } from "@/components/checkout/checkout-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { PLATFORM, ZAKAT } from "@/lib/catalog";
import { formatDZD, formatNumber, parseAmount } from "@/lib/format";

const NISAB_GOLD = ZAKAT.goldNisabGrams * ZAKAT.goldPricePerGram;
const NISAB_SILVER = ZAKAT.silverNisabGrams * ZAKAT.silverPricePerGram;
const NISAB = Math.min(NISAB_GOLD, NISAB_SILVER);
const NISAB_METAL: "gold" | "silver" = NISAB_GOLD <= NISAB_SILVER ? "gold" : "silver";

type FieldKey = "cash" | "gold" | "silver" | "business" | "investments" | "liabilities";

export function ZakatCalculator() {
  const { t, lang } = useI18n();
  const checkout = useCheckout();
  const [values, setValues] = useState<Record<FieldKey, string>>({
    cash: "",
    gold: "",
    silver: "",
    business: "",
    investments: "",
    liabilities: "",
  });

  const set = (k: FieldKey, v: string) => setValues((prev) => ({ ...prev, [k]: v.replace(/[^\d]/g, "").slice(0, 10) }));

  const calc = useMemo(() => {
    const cash = parseAmount(values.cash);
    const gold = parseAmount(values.gold);
    const silver = parseAmount(values.silver);
    const business = parseAmount(values.business);
    const investments = parseAmount(values.investments);
    const liabilities = parseAmount(values.liabilities);

    const goldValue = gold * ZAKAT.goldPricePerGram;
    const silverValue = silver * ZAKAT.silverPricePerGram;
    const net = Math.max(0, cash + goldValue + silverValue + business + investments - liabilities);
    const eligible = net >= NISAB && net > 0;
    const due = eligible ? Math.round(net * ZAKAT.rate) : 0;
    return { cash, gold, silver, business, investments, liabilities, goldValue, silverValue, net, eligible, due };
  }, [values]);

  const reset = () => setValues({ cash: "", gold: "", silver: "", business: "", investments: "", liabilities: "" });

  const inputs: { key: FieldKey; label: string; hint?: string }[] = [
    { key: "cash", label: t("zakat.cashLabel") },
    { key: "gold", label: t("zakat.goldLabel"), hint: t("zakat.goldHint") },
    { key: "silver", label: t("zakat.silverLabel") },
    { key: "business", label: t("zakat.businessLabel") },
    { key: "investments", label: t("zakat.investmentsLabel") },
    { key: "liabilities", label: t("zakat.liabilitiesLabel") },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6 lg:col-span-3">
        <div className="grid gap-4 sm:grid-cols-2">
          {inputs.map((f) => (
            <div key={f.key} className={f.key === "cash" ? "sm:col-span-2" : undefined}>
              <Label htmlFor={`zk-${f.key}`} className="mb-1.5 text-[13px]">{f.label}</Label>
              <Input
                id={`zk-${f.key}`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={values[f.key]}
                onChange={(e) => set(f.key, e.target.value)}
                className="h-11 text-base font-bold tabular-nums"
              />
              {f.hint ? <p className="mt-1 text-[11px] text-muted-foreground">{f.hint}</p> : null}
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="size-3.5" /> {t("zakat.reset")}
          </Button>
          <p className="text-[11px] text-muted-foreground">
            {t("zakat.pricesNote", { gold: formatNumber(ZAKAT.goldPricePerGram), silver: formatNumber(ZAKAT.silverPricePerGram) })}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:col-span-2">
        <div className="flex-1 rounded-3xl border border-primary/25 bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-800 p-5 text-white shadow-lift sm:p-6">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-100/80">
            <Scale className="size-4" /> {t("zakat.nisabTitle")}
          </p>
          <ul className="mt-3 space-y-1.5 text-[13px] text-emerald-50/90">
            <li className="flex items-center justify-between gap-2">
              <span>{t("zakat.nisabGold", { grams: ZAKAT.goldNisabGrams, amount: formatDZD(NISAB_GOLD, lang) })}</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span>{t("zakat.nisabSilver", { grams: ZAKAT.silverNisabGrams, amount: formatDZD(NISAB_SILVER, lang) })}</span>
            </li>
          </ul>
          <p className="mt-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold">
            {t("zakat.nisabRetained", {
              amount: formatDZD(NISAB, lang),
              metal: NISAB_METAL === "silver" ? (lang === "ar" ? "الفضة" : "argent") : (lang === "ar" ? "الذهب" : "or"),
            })}
          </p>

          <dl className="mt-4 space-y-1.5 border-t border-white/15 pt-3 text-[13px]">
            <div className="flex justify-between gap-2">
              <dt className="text-emerald-50/85">{t("zakat.goldValue")}</dt>
              <dd className="font-semibold tabular-nums">{formatDZD(calc.goldValue, lang)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-emerald-50/85">{t("zakat.silverValue")}</dt>
              <dd className="font-semibold tabular-nums">{formatDZD(calc.silverValue, lang)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-emerald-50/85">{t("zakat.liabilities")}</dt>
              <dd className="font-semibold tabular-nums">− {formatDZD(calc.liabilities, lang)}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-white/15 pt-1.5">
              <dt className="font-bold">{t("zakat.totalAssets")}</dt>
              <dd className="font-extrabold tabular-nums">{formatDZD(calc.net, lang)}</dd>
            </div>
          </dl>

          <div className="mt-4 rounded-2xl bg-white p-4 text-emerald-950 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700">
              <Coins className="size-3.5" /> {t("zakat.dueLabel")}
            </p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums text-emerald-700">{formatDZD(calc.due, lang)}</p>
            {!calc.eligible ? (
              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                {t("zakat.belowNisab")}
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] leading-snug text-emerald-800/80">{t("zakat.urgentPoolNote")}</p>
            )}
            <Button
              type="button"
              variant="gold"
              className="mt-3 w-full"
              disabled={!calc.eligible}
              onClick={() =>
                checkout.open({
                  mode: "POOL",
                  amount: Math.max(PLATFORM.minDonation, calc.due),
                  isZakat: true,
                })
              }
            >
              <HandHeart className="size-4" /> {t("zakat.donateZakat")}
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-border/70 bg-muted/40 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <Calculator className="size-3.5 text-primary" /> {t("zakat.howTitle")}
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{t("zakat.howText")}</p>
        </div>
      </div>
    </div>
  );
}
