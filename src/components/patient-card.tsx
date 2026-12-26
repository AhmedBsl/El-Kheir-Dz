"use client";

import Link from "next/link";
import { BadgeCheck, Clock3, Eye, HandHeart, Images, MapPin, Sparkles, Star } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { useCheckout } from "@/components/checkout/checkout-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { CaseCard } from "@/lib/cases";
import { PLATFORM, specialtyMeta } from "@/lib/catalog";
import { formatDZD, formatNumber, progressPercent, remainingAmount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { wilayaName } from "@/lib/wilayas";

export function PatientCard({ item }: { item: CaseCard }) {
  const { t, lang } = useI18n();
  const checkout = useCheckout();
  const meta = specialtyMeta(item.specialty);
  const Icon = meta.icon;

  const percent = progressPercent(item.raisedAmount, item.goal);
  const completed = item.status === "COMPLETED";
  const funded = percent >= 100 || completed;
  const urgent = item.urgency === "URGENT_24H" && !completed;
  const almost = !funded && percent >= PLATFORM.almostFundedPercent;
  const isNew =
    !completed &&
    !!item.activatedAt &&
    Date.now() - new Date(item.activatedAt).getTime() < PLATFORM.newlyActivatedDays * 24 * 60 * 60 * 1000;
  const remaining = remainingAmount(item.raisedAmount, item.goal);
  const href = `/patients/${item.id}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-border/70 bg-card shadow-soft card-hover">
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-muted">
        {item.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.coverUrl}
            alt={item.patientName}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className={cn("grid size-full place-items-center bg-gradient-to-br text-white", meta.gradient)}>
            <Icon className="size-16 opacity-80" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/5 to-slate-950/15" />

        <div className="absolute start-3 top-3 flex flex-wrap gap-1.5">
          {urgent ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-70" />
                <span className="relative inline-flex size-2 rounded-full bg-white" />
              </span>
              {t("card.urgent")}
            </span>
          ) : null}
          {almost ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-amber-950 shadow-sm">
              <Star className="size-3 fill-current" /> {t("card.almost")}
            </span>
          ) : null}
          {isNew ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              <Sparkles className="size-3" /> {t("card.new")}
            </span>
          ) : null}
          {completed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              <BadgeCheck className="size-3.5" /> {t("card.completed")}
            </span>
          ) : null}
        </div>

        <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-950/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
          <Images className="size-3.5" />
          {t("card.photosDocs", { count: item.mediaCount || 1 })}
        </span>

        <div className="absolute bottom-3 start-3 end-3 flex items-end justify-between gap-2">
          <span className="stamp-verified bg-white/95 text-emerald-800 shadow-sm backdrop-blur-sm dark:bg-white/90">
            <BadgeCheck className="size-3.5" />
            {t("card.verifiedStamp")}
          </span>
          {!completed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[11px] font-bold text-slate-800">
              <Clock3 className="size-3" />
              {t(`urgency.${item.urgency}` as "urgency.HIGH")}
            </span>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r px-2.5 py-1 text-[11px] font-bold text-white", meta.gradient)}>
            <Icon className="size-3" />
            {lang === "ar" ? meta.ar : meta.fr}
          </span>
          <span dir="ltr" className="font-mono text-[11px] font-bold text-muted-foreground">
            {item.code}
          </span>
        </div>

        <h3 className="mt-2.5 truncate text-lg font-extrabold leading-tight">
          <Link href={href} className="hover:text-primary">
            {item.patientName}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span>
            {t("card.age", { age: item.age })} · {item.gender === "F" ? t("patient.genderF") : t("patient.genderM")}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5 text-primary" />
            {wilayaName(item.wilayaCode, lang)}
          </span>
        </p>

        <div className="mt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-extrabold text-primary">{t("card.percent", { percent })}</span>
            <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
              {formatDZD(item.raisedAmount, lang)} / {formatDZD(item.goal, lang)}
            </span>
          </div>
          <Progress
            value={percent}
            shimmer={!funded}
            className="mt-1.5 h-2.5"
            indicatorClassName={funded ? "from-sky-500 to-blue-500" : undefined}
          />
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">
              {t("card.target")} : <span className="font-bold text-foreground tabular-nums">{formatNumber(item.goal)}</span>
            </span>
            {completed ? (
              <Badge variant="info" className="gap-1">
                <BadgeCheck className="size-3" /> {t("card.completed")}
              </Badge>
            ) : remaining > 0 ? (
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                {t("card.remaining")} : <span className="tabular-nums">{formatDZD(remaining, lang)}</span>
              </span>
            ) : (
              <Badge variant="success" className="gap-1">
                <BadgeCheck className="size-3" /> {t("card.fullyFunded")}
              </Badge>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 pt-1 sm:flex-row">
          <Button asChild variant="outline" size="sm" className="h-9 flex-1">
            <Link href={href}>
              <Eye className="size-4" />
              {completed ? t("card.inspectFile") : t("card.inspectFile")}
            </Link>
          </Button>
          {!completed ? (
            <Button
              type="button"
              variant="gold"
              size="sm"
              className="h-9 flex-1"
              onClick={() =>
                checkout.open({
                  mode: "DIRECT",
                  caseId: item.id,
                  caseCode: item.code,
                  patientName: item.patientName,
                  wilayaCode: item.wilayaCode,
                  goal: item.goal,
                  raised: item.raisedAmount,
                })
              }
            >
              <HandHeart className="size-4" />
              {t("card.donate")}
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
