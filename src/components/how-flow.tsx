"use client";

import { useState } from "react";
import {
  BadgeCheck,
  ClipboardCheck,
  CreditCard,
  FileUp,
  HandHeart,
  Receipt,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import type { TranslationKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Step = {
  icon: typeof FileUp;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  chips: TranslationKey[];
  tone: string;
};

const PATIENT_STEPS: Step[] = [
  {
    icon: FileUp,
    titleKey: "how.step1Title",
    descKey: "how.step1Desc",
    chips: ["patient.photo", "patient.prescription", "patient.invoice", "patient.lab", "wizard.privacyBlur"],
    tone: "from-emerald-500 to-teal-600",
  },
  {
    icon: ClipboardCheck,
    titleKey: "how.step2Title",
    descKey: "how.step2Desc",
    chips: ["patient.evaluationSummary", "patient.costBreakdown", "card.verifiedStamp"],
    tone: "from-teal-500 to-cyan-600",
  },
  {
    icon: BadgeCheck,
    titleKey: "how.step3Title",
    descKey: "how.step3Desc",
    chips: ["how.pillar1Title", "home.quickNew", "nav.stories"],
    tone: "from-amber-500 to-orange-500",
  },
  {
    icon: HandHeart,
    titleKey: "how.step4Title",
    descKey: "how.step4Desc",
    chips: ["checkout.methodCib", "checkout.methodEdahabia", "checkout.methodBaridiMob", "checkout.methodCcp"],
    tone: "from-rose-500 to-pink-600",
  },
  {
    icon: Receipt,
    titleKey: "how.step5Title",
    descKey: "how.step5Desc",
    chips: ["patient.updatesTitle", "checkout.successReceipt", "home.trust2Title"],
    tone: "from-sky-500 to-blue-600",
  },
];

const DONOR_STEPS: Step[] = [
  {
    icon: Store,
    titleKey: "home.storeTitle",
    descKey: "home.storeSubtitle",
    chips: ["card.verifiedStamp", "patient.evaluationTitle", "home.quickUrgent"],
    tone: "from-emerald-500 to-teal-600",
  },
  {
    icon: HandHeart,
    titleKey: "how.step4Title",
    descKey: "how.step4Desc",
    chips: ["checkout.modeDirect", "checkout.modePool", "checkout.isZakat"],
    tone: "from-amber-500 to-orange-500",
  },
  {
    icon: CreditCard,
    titleKey: "checkout.methodTitle",
    descKey: "home.trust3Desc",
    chips: ["checkout.methodCib", "checkout.methodEdahabia", "checkout.methodBaridiMob", "checkout.methodCcp"],
    tone: "from-rose-500 to-pink-600",
  },
  {
    icon: Receipt,
    titleKey: "home.trust2Title",
    descKey: "home.trust2Desc",
    chips: ["checkout.successReceipt", "dd.historyTitle", "dd.transparencyTitle"],
    tone: "from-sky-500 to-blue-600",
  },
  {
    icon: ShieldCheck,
    titleKey: "home.trust1Title",
    descKey: "how.pillar3Desc",
    chips: ["how.pillar3Title", "home.statDonors", "how.step5Title"],
    tone: "from-violet-500 to-purple-600",
  },
];

export function HowFlow() {
  const { t } = useI18n();
  const [flow, setFlow] = useState<"patient" | "donor">("patient");
  const [active, setActive] = useState(0);
  const steps = flow === "patient" ? PATIENT_STEPS : DONOR_STEPS;
  const safe = Math.min(active, steps.length - 1);
  const current = steps[safe];
  const CurrentIcon = current.icon;

  return (
    <div className="overflow-hidden rounded-[2rem] border border-border/70 bg-card shadow-soft">
      <div className="flex flex-col gap-3 border-b border-border/70 bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="inline-flex w-fit rounded-2xl border border-border/70 bg-card p-1">
          <button
            type="button"
            onClick={() => {
              setFlow("patient");
              setActive(0);
            }}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-bold transition-colors",
              flow === "patient" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t("how.flowPatient")}
          </button>
          <button
            type="button"
            onClick={() => {
              setFlow("donor");
              setActive(0);
            }}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-bold transition-colors",
              flow === "donor" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t("how.flowDonor")}
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          {steps.map((s, i) => (
            <button
              key={s.titleKey}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`${i + 1}`}
              className={cn(
                "h-2 rounded-full transition-all",
                i === safe ? "w-7 bg-primary" : "w-2.5 bg-border hover:bg-primary/40",
              )}
            />
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12">
        <ol className="flex gap-2 overflow-x-auto border-b border-border/70 p-4 no-scrollbar lg:col-span-5 lg:flex-col lg:gap-1.5 lg:border-b-0 lg:border-e lg:p-5">
          {steps.map((s, i) => {
            const Icon = s.icon;
            const on = i === safe;
            return (
              <li key={s.titleKey} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  className={cn(
                    "flex w-60 items-center gap-3 rounded-2xl border p-3 text-start transition-all lg:w-full",
                    on ? "border-primary/40 bg-primary-soft shadow-sm" : "border-transparent hover:bg-accent/60",
                  )}
                >
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl text-white shadow-sm", on ? `bg-gradient-to-br ${s.tone}` : "bg-muted-foreground/30")}>
                    <Icon className="size-4.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={cn("block truncate text-sm font-bold", on && "text-primary")}>{t(s.titleKey)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="relative flex flex-col justify-center gap-4 p-5 sm:p-8 lg:col-span-7">
          <div className={cn("absolute -end-10 -top-10 size-44 rounded-full bg-gradient-to-br opacity-15 blur-2xl", current.tone)} />
          <span className={cn("relative grid size-16 place-items-center rounded-3xl bg-gradient-to-br text-white shadow-lift", current.tone)}>
            <CurrentIcon className="size-8" />
          </span>
          <div className="relative">
            <p className="font-mono text-xs font-bold text-primary">
              {String(safe + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")} · {flow === "patient" ? t("how.flowPatient") : t("how.flowDonor")}
            </p>
            <h3 className="mt-1.5 text-xl font-extrabold leading-snug sm:text-2xl">{t(current.titleKey)}</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">{t(current.descKey)}</p>
          </div>
          <div className="relative flex flex-wrap gap-1.5">
            {current.chips.map((k) => (
              <span key={k} className="rounded-full border border-border/70 bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                {t(k)}
              </span>
            ))}
          </div>
          <div className="relative mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActive((i) => (i - 1 + steps.length) % steps.length)}
              className="rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => setActive((i) => (i + 1) % steps.length)}
              className="rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
