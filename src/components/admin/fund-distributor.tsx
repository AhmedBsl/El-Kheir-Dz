"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Flame, Layers, Loader2, Play, Scale, Target, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import type { DistributionMethod, Urgency } from "@/lib/catalog";
import { formatDZD, parseAmount, progressPercent } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type FundStats = {
  total: number;
  distributed: number;
  balance: number;
  contributions: number;
  distributions: number;
  contributors: number;
};

export type FundPreviewCase = {
  id: string;
  code: string;
  patientName: string;
  urgency: Urgency;
  goal: number;
  raisedAmount: number;
};

export type FundPreview = {
  balance: number;
  plan: { allocations: { caseId: string; amount: number }[]; allocated: number; unallocated: number };
  cases: FundPreviewCase[];
};

const METHODS: { value: DistributionMethod; labelKey: TranslationKey; descKey: TranslationKey; icon: typeof Scale }[] = [
  { value: "EQUAL", labelKey: "ad.fundMethodEqual", descKey: "ad.fundMethodEqualDesc", icon: Scale },
  { value: "URGENCY", labelKey: "ad.fundMethodUrgency", descKey: "ad.fundMethodUrgencyDesc", icon: Flame },
  { value: "ALMOST_FUNDED", labelKey: "ad.fundMethodAlmost", descKey: "ad.fundMethodAlmostDesc", icon: Target },
];

const URGENCY_VARIANTS: Record<Urgency, "danger" | "warning" | "muted"> = {
  URGENT_24H: "danger",
  HIGH: "warning",
  NORMAL: "muted",
};

export function FundDistributor({ stats, initialPreview }: { stats: FundStats; initialPreview: FundPreview | null }) {
  const { t, lang } = useI18n();
  const router = useRouter();

  const [method, setMethod] = useState<DistributionMethod>("EQUAL");
  const [amountInput, setAmountInput] = useState("");
  const [preview, setPreview] = useState<FundPreview | null>(initialPreview);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const requested = useMemo(() => {
    const raw = parseAmount(amountInput);
    if (stats.balance <= 0) return 0;
    return raw > 0 ? Math.min(raw, stats.balance) : stats.balance;
  }, [amountInput, stats.balance]);

  useEffect(() => {
    if (requested <= 0) {
      setPreview(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/pool/preview?amount=${requested}&method=${method}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as FundPreview;
        if (!cancelled) setPreview(data);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [method, requested]);

  const rows = useMemo(() => {
    if (!preview) return [];
    const byId = new Map(preview.cases.map((c) => [c.id, c]));
    return preview.plan.allocations.flatMap((alloc) => {
      const kase = byId.get(alloc.caseId);
      return kase ? [{ alloc, kase }] : [];
    });
  }, [preview]);

  async function run() {
    setRunning(true);
    try {
      const raw = parseAmount(amountInput);
      const res = await fetch("/api/admin/pool/distribute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method,
          amount: raw > 0 ? Math.min(raw, stats.balance) : undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as { amount?: number; allocatedCount?: number; error?: string } | null;
      if (!res.ok) {
        if (data?.error === "NO_BALANCE") toast.error(t("ad.fundNoBalance"));
        else if (data?.error === "NO_ACTIVE_CASES") toast.error(t("ad.fundNoCases"));
        else toast.error(t("common.error"));
        setConfirmOpen(false);
        return;
      }
      toast.success(t("ad.fundRunSuccess", { amount: formatDZD(data?.amount ?? 0, lang), count: data?.allocatedCount ?? 0 }));
      setConfirmOpen(false);
      setAmountInput("");
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">{t("ad.fundTitle")}</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t("ad.fundSubtitle")}</p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-primary/25 bg-primary-soft/60 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-primary">
            <Wallet className="size-3.5" />
            {t("ad.fundBalance")}
          </p>
          <p className="mt-1.5 truncate text-2xl font-extrabold tabular-nums text-primary">{formatDZD(stats.balance, lang)}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
          <p className="text-xs font-bold text-muted-foreground">{t("ad.fundTotal")}</p>
          <p className="mt-1.5 truncate text-2xl font-extrabold tabular-nums">{formatDZD(stats.total, lang)}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
          <p className="text-xs font-bold text-muted-foreground">{t("ad.fundDistributed")}</p>
          <p className="mt-1.5 truncate text-2xl font-extrabold tabular-nums">{formatDZD(stats.distributed, lang)}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
          <p className="text-xs font-bold text-muted-foreground">{t("ad.fundContributors")}</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums">{stats.contributors}</p>
        </div>
      </section>

      {stats.balance <= 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          {t("ad.fundNoBalance")}
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Method + amount */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6 lg:col-span-5">
            <h3 className="text-base font-extrabold">{t("ad.fundMethodTitle")}</h3>
            <div className="mt-3 space-y-2">
              {METHODS.map((m) => {
                const Icon = m.icon;
                const selected = method === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={selected}
                    disabled={running}
                    onClick={() => setMethod(m.value)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl border p-3 text-start transition-colors disabled:opacity-60",
                      selected
                        ? "border-primary bg-primary-soft/60 ring-1 ring-primary/30"
                        : "border-border/70 bg-muted/30 hover:bg-accent",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        selected ? "bg-primary text-primary-foreground" : "border border-border/70 bg-card text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold">{t(m.labelKey)}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{t(m.descKey)}</span>
                    </span>
                    {selected ? <Check className="mt-1 size-4 shrink-0 text-primary" /> : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-1.5">
              <Label htmlFor="fund-amount">{t("ad.fundAmountLabel")}</Label>
              <Input
                id="fund-amount"
                inputMode="numeric"
                autoComplete="off"
                value={amountInput}
                disabled={running}
                placeholder={formatDZD(stats.balance, lang)}
                onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ""))}
              />
              <p className="text-[11px] text-muted-foreground">{t("ad.fundAmountHint")}</p>
            </div>
          </section>

          {/* Live preview */}
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
                  <Layers className="size-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold">{t("ad.fundPreview")}</h3>
                  <p className="text-xs text-muted-foreground">{t("ad.fundPreviewTitle", { amount: formatDZD(requested, lang) })}</p>
                </div>
              </div>
              {loading ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
            </div>

            {rows.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-center text-sm text-muted-foreground">
                {loading ? t("common.loading") : t("ad.fundNoCases")}
              </p>
            ) : (
              <ul className={cn("mt-4 space-y-2 transition-opacity", loading && "opacity-60")}>
                {rows.map(({ alloc, kase }) => {
                  const remaining = Math.max(0, kase.goal - kase.raisedAmount);
                  const after = kase.raisedAmount + alloc.amount;
                  const pct = progressPercent(after, kase.goal);
                  return (
                    <li key={alloc.caseId} className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                            {kase.patientName}
                            <span className="font-mono text-[11px] font-semibold text-muted-foreground">{kase.code}</span>
                            <Badge variant={URGENCY_VARIANTS[kase.urgency]}>{t(`urgency.${kase.urgency}`)}</Badge>
                          </p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                            {t("ad.fundCaseRaised", { raised: formatDZD(kase.raisedAmount, lang), target: formatDZD(kase.goal, lang) })}
                            {" · "}
                            {t("ad.fundRemaining")}: {formatDZD(remaining, lang)}
                          </p>
                        </div>
                        <div className="text-end">
                          <p className="text-sm font-extrabold tabular-nums text-primary">+{formatDZD(alloc.amount, lang)}</p>
                          <p className="text-[11px] font-bold tabular-nums text-muted-foreground">{pct}%</p>
                        </div>
                      </div>
                      <Progress value={pct} className="mt-2 h-1.5" />
                    </li>
                  );
                })}
              </ul>
            )}

            {preview && rows.length > 0 ? (
              <>
                <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-muted/40 p-2.5">
                    <dt className="text-[11px] font-bold text-muted-foreground">{t("checkout.simTotal")}</dt>
                    <dd className="mt-0.5 truncate text-sm font-extrabold tabular-nums text-primary">
                      {formatDZD(preview.plan.allocated, lang)}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-muted/40 p-2.5">
                    <dt className="text-[11px] font-bold text-muted-foreground">{t("checkout.simRemaining")}</dt>
                    <dd className="mt-0.5 truncate text-sm font-extrabold tabular-nums">
                      {formatDZD(preview.plan.unallocated, lang)}
                    </dd>
                  </div>
                </dl>
                {preview.plan.unallocated > 0 ? (
                  <p className="mt-2 text-center text-[11px] text-muted-foreground">
                    {t("checkout.simRemaining")} — {t("ad.fundCapped")}
                  </p>
                ) : null}
              </>
            ) : null}

            <Button
              size="lg"
              className="mt-4 w-full"
              onClick={() => setConfirmOpen(true)}
              disabled={loading || running || rows.length === 0}
            >
              {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {t("ad.fundRun")}
            </Button>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">{t("ad.fundRunHint")}</p>
          </section>
        </div>
      )}

      <Dialog
        open={confirmOpen}
        onOpenChange={(o) => {
          if (running) return;
          setConfirmOpen(o);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("ad.fundRun")}</DialogTitle>
            <DialogDescription>
              {preview
                ? t("ad.fundRunConfirm", { amount: formatDZD(preview.plan.allocated, lang), count: rows.length })
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)} disabled={running}>
              {t("common.cancel")}
            </Button>
            <Button type="button" onClick={() => void run()} disabled={running}>
              {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {t("ad.fundRun")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
