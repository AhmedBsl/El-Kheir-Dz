"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, Lock, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { formatDZD } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/catalog";

export function SandboxCheckout({
  paymentId,
  amount,
  method,
  mode,
  caseCode,
  patientName,
  holderName,
}: {
  paymentId: string;
  amount: number;
  method: "CIB" | "EDAHABIA";
  mode: "DIRECT" | "POOL";
  caseCode: string | null;
  patientName: string | null;
  holderName: string;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<"pay" | "fail" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [card, setCard] = useState(method === "CIB" ? "6280 5800 0000 0008" : "6280 5800 0000 0002");
  const [expiry, setExpiry] = useState("12/29");
  const [cvv, setCvv] = useState("123");
  const [holder, setHolder] = useState(holderName);

  async function run(outcome: "success" | "failed") {
    setError(null);
    setBusy(outcome === "success" ? "pay" : "fail");
    try {
      const res = await fetch(`/api/payments/${paymentId}/sandbox`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome }),
      });
      const data = (await res.json().catch(() => null)) as { status?: string; error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? t("common.error"));
        return;
      }
      if (outcome === "success") {
        toast.success(t("checkout.successTitle"));
        router.push(`/receipt/${paymentId}`);
        router.refresh();
      } else {
        toast.error(t("checkout.sandboxFail"));
        router.refresh();
      }
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Wallet visual */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-5 text-white shadow-lift">
        <div className="absolute inset-0 bg-dots text-white/10" />
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-50/80">{method === "CIB" ? "CIB — SATIM" : "Edahabia — Algérie Poste"}</span>
            <ShieldCheck className="size-5 text-white/80" />
          </div>
          <p dir="ltr" className="mt-6 font-mono text-lg font-bold tracking-[0.18em]">{card || "•••• •••• •••• ••••"}</p>
          <div className="mt-3 flex items-end justify-between text-xs">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-emerald-50/70">{t("checkout.sandboxHolder")}</p>
              <p className="font-bold uppercase">{holder || "—"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-emerald-50/70">{t("checkout.sandboxExpiry")}</p>
              <p dir="ltr" className="font-mono font-bold">{expiry || "MM/AA"}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Amount summary */}
      <div className="rounded-2xl border border-border/70 bg-muted/40 p-4">
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{t("checkout.summaryMode")}</dt>
            <dd className="font-semibold">{mode === "POOL" ? t("checkout.summaryPool") : t("checkout.modeDirect")}</dd>
          </div>
          {mode === "DIRECT" && patientName ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{t("checkout.summaryPatient")}</dt>
              <dd className="max-w-[60%] truncate font-semibold">
                {patientName} {caseCode ? <span className="text-muted-foreground">· {caseCode}</span> : null}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{t("checkout.methodTitle")}</dt>
            <dd className="font-semibold">{PAYMENT_METHOD_LABELS[method][lang]}</dd>
          </div>
          <div className="mt-1 flex justify-between gap-2 border-t border-border/70 pt-2 text-base">
            <dt className="font-bold">{t("checkout.summaryTotal")}</dt>
            <dd className="font-extrabold tabular-nums text-primary">{formatDZD(amount, lang)}</dd>
          </div>
        </dl>
      </div>

      {/* Sandbox card form */}
      <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <CreditCard className="size-4 text-primary" />
          {t("checkout.walletTitle")}
        </p>
        <div>
          <Label htmlFor="sb-card" className="mb-1">{t("checkout.sandboxCard")}</Label>
          <Input id="sb-card" dir="ltr" inputMode="numeric" value={card} onChange={(e) => setCard(e.target.value.slice(0, 23))} className="font-mono" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="sb-exp" className="mb-1">{t("checkout.sandboxExpiry")}</Label>
            <Input id="sb-exp" dir="ltr" value={expiry} onChange={(e) => setExpiry(e.target.value.slice(0, 5))} className="font-mono" />
          </div>
          <div>
            <Label htmlFor="sb-cvv" className="mb-1">{t("checkout.sandboxCvv")}</Label>
            <Input id="sb-cvv" dir="ltr" inputMode="numeric" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} className="font-mono" />
          </div>
        </div>
        <div>
          <Label htmlFor="sb-holder" className="mb-1">{t("checkout.sandboxHolder")}</Label>
          <Input id="sb-holder" value={holder} onChange={(e) => setHolder(e.target.value.slice(0, 60))} />
        </div>

        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">{t("checkout.sandboxNotice")}</p>

        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">{error}</p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" onClick={() => run("success")} disabled={busy !== null} className="flex-1" size="lg">
            {busy === "pay" ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
            {t("checkout.sandboxPay")}
          </Button>
          <Button type="button" variant="outline" onClick={() => run("failed")} disabled={busy !== null}>
            {busy === "fail" ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4 text-destructive" />}
            {t("checkout.sandboxFail")}
          </Button>
        </div>
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-primary" />
          {t("checkout.methodCardDesc")}
        </p>
      </div>
    </div>
  );
}
