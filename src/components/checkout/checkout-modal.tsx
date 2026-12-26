"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Check,
  Copy,
  CreditCard,
  FileImage,
  HeartHandshake,
  Info,
  Landmark,
  Loader2,
  Lock,
  Receipt,
  ShieldCheck,
  Smartphone,
  Upload,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { SheetContent, Dialog, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { PAYMENT_INFO, PLATFORM, type DistributionMethod, type PaymentMethod } from "@/lib/catalog";
import { formatDZD, formatNumber, parseAmount, progressPercent, remainingAmount } from "@/lib/format";
import { wilayaName } from "@/lib/wilayas";
import { cn } from "@/lib/utils";

export type CheckoutOptions = {
  mode?: "DIRECT" | "POOL";
  caseId?: string;
  caseCode?: string;
  patientName?: string;
  wilayaCode?: number;
  goal?: number;
  raised?: number;
  amount?: number;
  isZakat?: boolean;
};

type CaseOption = {
  id: string;
  code: string;
  patientName: string;
  wilayaCode: number;
  specialty: string;
  urgency: string;
  goal: number;
  raisedAmount: number;
  status: string;
};

type PreviewAlloc = { caseId: string; amount: number };
type PreviewCase = { id: string; code: string; patientName: string; urgency: string; goal: number; raisedAmount: number };
type PreviewData = {
  balance: number;
  plan: { allocations: PreviewAlloc[]; allocated: number; unallocated: number };
  cases: PreviewCase[];
};

type CreatedPayment = {
  id: string;
  method: PaymentMethod;
  amount: number;
  mode: "DIRECT" | "POOL";
  status: string;
  checkoutUrl?: string | null;
};

const QUICK_AMOUNTS = [1000, 2000, 5000, 10000, 25000];
const SIM_METHODS: { value: DistributionMethod; key: "checkout.simEqual" | "checkout.simUrgency" | "checkout.simAlmost" }[] = [
  { value: "EQUAL", key: "checkout.simEqual" },
  { value: "URGENCY", key: "checkout.simUrgency" },
  { value: "ALMOST_FUNDED", key: "checkout.simAlmost" },
];

const METHODS: { value: PaymentMethod; key: "checkout.methodCib" | "checkout.methodEdahabia" | "checkout.methodBaridiMob" | "checkout.methodCcp"; card: boolean; icon: typeof CreditCard }[] = [
  { value: "CIB", key: "checkout.methodCib", card: true, icon: CreditCard },
  { value: "EDAHABIA", key: "checkout.methodEdahabia", card: true, icon: Wallet },
  { value: "BARIDIMOB", key: "checkout.methodBaridiMob", card: false, icon: Smartphone },
  { value: "CCP", key: "checkout.methodCcp", card: false, icon: Landmark },
];

export function CheckoutModal({
  open,
  opts,
  onClose,
  onOpenChange,
}: {
  open: boolean;
  opts: CheckoutOptions;
  onClose: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();

  const [mode, setMode] = useState<"DIRECT" | "POOL">(opts.mode ?? "POOL");
  const [caseId, setCaseId] = useState<string>(opts.caseId ?? "");
  const [amountStr, setAmountStr] = useState<string>(opts.amount ? String(opts.amount) : "5000");
  const [method, setMethod] = useState<PaymentMethod>("CIB");
  const [isZakat, setIsZakat] = useState<boolean>(Boolean(opts.isZakat));
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [simMethod, setSimMethod] = useState<DistributionMethod>(opts.isZakat ? "URGENCY" : "EQUAL");

  const [cases, setCases] = useState<CaseOption[]>([]);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  const [step, setStep] = useState<"form" | "offline" | "pending">("form");
  const [created, setCreated] = useState<CreatedPayment | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const proofInputRef = useRef<HTMLInputElement>(null);

  const amount = parseAmount(amountStr);
  const amountValid = amount >= PLATFORM.minDonation && amount <= PLATFORM.maxDonation;

  // Load ACTIVE verified cases for the picker
  useEffect(() => {
    if (!open) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/cases?status=ACTIVE&limit=60&sort=urgent", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { items: CaseOption[] };
        if (alive) setCases(data.items ?? []);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, [open]);

  // Keep the case passed via options selectable even before the list loads
  const selectedCase = useMemo(() => {
    if (!caseId) return null;
    const fromList = cases.find((c) => c.id === caseId);
    if (fromList) return fromList;
    if (opts.caseId === caseId) {
      return {
        id: caseId,
        code: opts.caseCode ?? "—",
        patientName: opts.patientName ?? "—",
        wilayaCode: opts.wilayaCode ?? 0,
        specialty: "OTHER",
        urgency: "NORMAL",
        goal: opts.goal ?? 0,
        raisedAmount: opts.raised ?? 0,
        status: "ACTIVE",
      } satisfies CaseOption;
    }
    return null;
  }, [caseId, cases, opts]);

  // Live split simulator for the General Pool
  const loadPreview = useCallback(async (amt: number, m: DistributionMethod) => {
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/pool/preview?amount=${amt}&method=${m}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as PreviewData;
      setPreview(data);
    } catch {
      /* ignore */
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || mode !== "POOL" || !amountValid) {
      setPreview(null);
      return;
    }
    const id = setTimeout(() => {
      void loadPreview(amount, simMethod);
    }, 350);
    return () => clearTimeout(id);
  }, [open, mode, amount, amountValid, simMethod, loadPreview]);

  useEffect(() => {
    if (isZakat) setSimMethod("URGENCY");
  }, [isZakat]);

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("common.copied"));
    } catch {
      /* ignore */
    }
  }

  function validate(): boolean {
    if (!amountValid) {
      setError(t("checkout.amountInvalid", { min: formatNumber(PLATFORM.minDonation) }));
      return false;
    }
    if (mode === "DIRECT" && !caseId) {
      setError(t("checkout.patientRequired"));
      return false;
    }
    return true;
  }

  async function submit() {
    setError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          patientId: mode === "DIRECT" ? caseId : null,
          amount,
          method,
          isZakat,
          isAnonymous,
        }),
      });
      if (res.status === 401) {
        setAuthRequired(true);
        return;
      }
      const data = (await res.json().catch(() => null)) as { payment?: CreatedPayment; error?: string } | null;
      if (!res.ok || !data?.payment) {
        setError(data?.error ?? t("common.error"));
        return;
      }
      const payment = data.payment;
      const isCard = payment.method === "CIB" || payment.method === "EDAHABIA";
      if (isCard) {
        if (payment.checkoutUrl && /^https?:\/\//i.test(payment.checkoutUrl)) {
          window.location.href = payment.checkoutUrl;
          return;
        }
        onOpenChange(false);
        router.push(`/checkout/${payment.id}`);
        return;
      }
      setCreated(payment);
      setStep("offline");
    } catch {
      setError(t("common.networkError"));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitProof() {
    if (!created) return;
    if (!proofFile) {
      setError(t("checkout.proofRequired"));
      return;
    }
    setError(null);
    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append("file", proofFile);
      const res = await fetch(`/api/payments/${created.id}/receipt`, { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? t("common.error"));
        return;
      }
      setStep("pending");
    } catch {
      setError(t("common.networkError"));
    } finally {
      setUploadingProof(false);
    }
  }

  const nextPath = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
  const selectedMethod = METHODS.find((m) => m.value === method) ?? METHODS[0];
  const amountLabel = formatDZD(amountValid ? amount : 0, lang);
  const previewCase = (id: string) => preview?.cases.find((c) => c.id === id);
  const poolAllocations = preview?.plan.allocations ?? [];

  const cardCls = (active: boolean) =>
    cn(
      "rounded-xl border p-2.5 text-start transition-all",
      active
        ? "border-primary bg-primary-soft shadow-[0_0_0_1px_var(--color-primary)]"
        : "border-border bg-card hover:border-primary/40 hover:bg-accent/40",
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-lg" aria-describedby={undefined}>
        <DialogHeader className="border-b border-border/70 bg-gradient-to-br from-emerald-600 to-teal-700 pe-12 text-white">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-white/15">
              <HeartHandshake className="size-5" />
            </span>
            <div>
              <DialogTitle className="text-white">
                {step === "offline" ? t("checkout.offlineTitle") : step === "pending" ? t("checkout.pendingTitle") : t("checkout.title")}
              </DialogTitle>
              <DialogDescription className="text-xs text-emerald-50/85">
                {step === "offline" ? t("checkout.offlineDesc") : step === "pending" ? t("checkout.pendingDesc") : t("checkout.subtitle")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <DialogBody className="py-4">
          {authRequired ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-gold/40 bg-gold-soft/60 p-6 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-white text-amber-600 shadow-sm">
                <Lock className="size-6" />
              </span>
              <p className="text-base font-bold">{t("checkout.loginRequiredTitle")}</p>
              <p className="max-w-sm text-sm text-muted-foreground">{t("checkout.loginRequiredDesc")}</p>
              <div className="mt-1 flex w-full flex-col gap-2 sm:flex-row">
                <Button asChild className="flex-1">
                  <a href={`/login?next=${encodeURIComponent(nextPath)}`}>{t("checkout.loginRequiredCta")}</a>
                </Button>
                <Button asChild variant="outline" className="flex-1 bg-white">
                  <a href={`/register?next=${encodeURIComponent(nextPath)}&donate=1`}>{t("checkout.registerCta")}</a>
                </Button>
              </div>
            </div>
          ) : step === "form" ? (
            <div className="space-y-5">
              {/* Mode */}
              <section>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.modeTitle")}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setMode("DIRECT")} className={cardCls(mode === "DIRECT")}>
                    <span className="flex items-center gap-1.5 text-sm font-bold">
                      <UserRound className="size-4 text-primary" />
                      {t("checkout.modeDirect")}
                    </span>
                    <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{t("checkout.modeDirectDesc")}</span>
                  </button>
                  <button type="button" onClick={() => setMode("POOL")} className={cardCls(mode === "POOL")}>
                    <span className="flex items-center gap-1.5 text-sm font-bold">
                      <Users className="size-4 text-primary" />
                      {t("checkout.modePool")}
                    </span>
                    <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{t("checkout.modePoolDesc")}</span>
                  </button>
                </div>
              </section>

              {/* Patient picker (direct) */}
              {mode === "DIRECT" ? (
                <section>
                  <Label htmlFor="ck-case" className="mb-1.5">{t("checkout.choosePatient")}</Label>
                  <Select id="ck-case" value={caseId} onChange={(e) => setCaseId(e.target.value)}>
                    <option value="">{t("checkout.choosePatientPlaceholder")}</option>
                    {selectedCase && !cases.some((c) => c.id === selectedCase.id) ? (
                      <option value={selectedCase.id}>
                        {selectedCase.patientName} — {selectedCase.code}
                      </option>
                    ) : null}
                    {cases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.patientName} — {wilayaName(c.wilayaCode, lang)} — {progressPercent(c.raisedAmount, c.goal)}%
                      </option>
                    ))}
                  </Select>
                  {selectedCase ? (
                    <div className="mt-2 rounded-xl border border-border/70 bg-muted/40 p-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold">{selectedCase.patientName}</span>
                        <span className="text-muted-foreground">{selectedCase.code}</span>
                      </div>
                      <Progress value={progressPercent(selectedCase.raisedAmount, selectedCase.goal)} className="mt-2 h-2" />
                      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                        <span>{progressPercent(selectedCase.raisedAmount, selectedCase.goal)}%</span>
                        <span>{t("card.remaining")} : {formatDZD(remainingAmount(selectedCase.raisedAmount, selectedCase.goal), lang)}</span>
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* Amount */}
              <section>
                <Label htmlFor="ck-amount" className="mb-1.5">{t("checkout.amountLabel")}</Label>
                <div className="relative">
                  <Input
                    id="ck-amount"
                    inputMode="numeric"
                    autoComplete="off"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value.replace(/[^\d]/g, "").slice(0, 9))}
                    placeholder={t("checkout.amountPlaceholder")}
                    className="h-12 pe-12 text-lg font-extrabold tabular-nums"
                    aria-invalid={amountStr.length > 0 && !amountValid}
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-sm font-bold text-muted-foreground">
                    {lang === "ar" ? "دج" : "DA"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_AMOUNTS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAmountStr(String(v))}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-bold tabular-nums transition-colors",
                        amount === v
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                      )}
                    >
                      {formatNumber(v)}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">{t("checkout.amountHint", { min: formatNumber(PLATFORM.minDonation) })}</p>
              </section>

              {/* Options */}
              <section className="space-y-2">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-card p-3">
                  <input
                    type="checkbox"
                    checked={isZakat}
                    onChange={(e) => setIsZakat(e.target.checked)}
                    className="mt-0.5 size-4 accent-emerald-600"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-bold">
                      {t("checkout.isZakat")}
                      <span className="rounded-full bg-gold-soft px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">2.5%</span>
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {mode === "DIRECT" ? t("checkout.zakatDirectNote") : t("checkout.isZakatHint")}
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/70 bg-card p-3">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="mt-0.5 size-4 accent-emerald-600"
                  />
                  <span>
                    <span className="block text-sm font-bold">{t("checkout.anonymous")}</span>
                    <span className="block text-[11px] text-muted-foreground">{t("checkout.anonymousHint")}</span>
                  </span>
                </label>
              </section>

              {/* Pool simulator */}
              {mode === "POOL" ? (
                <section className="rounded-2xl border border-primary/25 bg-primary-soft/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold">{t("checkout.simTitle")}</p>
                    {previewLoading ? <Loader2 className="size-4 animate-spin text-primary" /> : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{t("checkout.poolNotice")}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {SIM_METHODS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setSimMethod(m.value)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors",
                          simMethod === m.value
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-muted-foreground hover:border-primary/50",
                        )}
                      >
                        {t(m.key)}
                      </button>
                    ))}
                  </div>
                  {preview && poolAllocations.length > 0 ? (
                    <>
                      <p className="mt-2.5 text-[11px] text-muted-foreground">
                        {t("checkout.simDesc", { count: preview.cases.length || poolAllocations.length })}
                      </p>
                      <ul className="mt-2 space-y-1.5">
                        {poolAllocations.slice(0, 6).map((a) => {
                          const c = previewCase(a.caseId);
                          if (!c) return null;
                          const before = progressPercent(c.raisedAmount, c.goal);
                          const after = progressPercent(c.raisedAmount + a.amount, c.goal);
                          return (
                            <li key={a.caseId} className="rounded-xl border border-border/60 bg-card p-2">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="truncate font-bold">{c.patientName}</span>
                                <span className="shrink-0 font-extrabold tabular-nums text-primary">+{formatDZD(a.amount, lang)}</span>
                              </div>
                              <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                                <div className="absolute inset-y-0 start-0 rounded-full bg-primary/30" style={{ width: `${after}%` }} />
                                <div className="absolute inset-y-0 start-0 rounded-full bg-primary" style={{ width: `${before}%` }} />
                              </div>
                              <p className="mt-1 text-[10px] text-muted-foreground">
                                {before}% → <span className="font-bold text-foreground">{after}%</span> · {c.code}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                      {poolAllocations.length > 6 ? (
                        <p className="mt-1.5 text-[11px] font-semibold text-primary">+{poolAllocations.length - 6}</p>
                      ) : null}
                      <div className="mt-2.5 flex items-center justify-between border-t border-primary/15 pt-2 text-xs">
                        <span className="font-semibold text-muted-foreground">{t("checkout.simTotal")}</span>
                        <span className="font-extrabold tabular-nums">{formatDZD(preview.plan.allocated, lang)}</span>
                      </div>
                      {preview.plan.unallocated > 0 ? (
                        <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>{t("checkout.simRemaining")}</span>
                          <span className="font-bold tabular-nums">{formatDZD(preview.plan.unallocated, lang)}</span>
                        </div>
                      ) : null}
                      <p className="mt-2 flex items-start gap-1 text-[10px] text-muted-foreground">
                        <Info className="mt-0.5 size-3 shrink-0" />
                        {t("checkout.simNote")}
                      </p>
                    </>
                  ) : !previewLoading ? (
                    <p className="mt-3 text-[11px] text-muted-foreground">{t("checkout.simEmpty")}</p>
                  ) : null}
                </section>
              ) : null}

              {/* Payment method */}
              <section>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.methodTitle")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {METHODS.map((m) => {
                    const Icon = m.icon;
                    const active = method === m.value;
                    return (
                      <button key={m.value} type="button" onClick={() => setMethod(m.value)} className={cn(cardCls(active), "flex items-center gap-2")}>
                        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-bold">{t(m.key)}</span>
                          <span className="block text-[10px] text-muted-foreground">
                            {m.card ? "CIB / SATIM" : "BaridiMob / CCP"}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-[11px] text-muted-foreground">
                  {selectedMethod.card ? <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" /> : <Smartphone className="mt-0.5 size-3.5 shrink-0 text-primary" />}
                  {selectedMethod.card ? t("checkout.methodCardDesc") : t("checkout.methodOfflineDesc")}
                </p>
              </section>

              {/* Summary */}
              <section className="rounded-2xl border border-border/80 bg-muted/40 p-3.5 text-sm">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.summary")}</p>
                <dl className="space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{t("checkout.summaryMode")}</dt>
                    <dd className="font-semibold">{mode === "POOL" ? t("checkout.summaryPool") : t("checkout.modeDirect")}</dd>
                  </div>
                  {mode === "DIRECT" ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">{t("checkout.summaryPatient")}</dt>
                      <dd className="max-w-[60%] truncate font-semibold">{selectedCase ? selectedCase.patientName : "—"}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{t("checkout.summaryAmount")}</dt>
                    <dd className="font-semibold tabular-nums">{amountLabel}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{t("checkout.summaryFee")}</dt>
                    <dd className="font-semibold text-primary">{t("checkout.summaryFeeValue")}</dd>
                  </div>
                  <div className="mt-1 flex justify-between gap-2 border-t border-border/70 pt-2 text-base">
                    <dt className="font-bold">{t("checkout.summaryTotal")}</dt>
                    <dd className="font-extrabold tabular-nums text-primary">{amountLabel}</dd>
                  </div>
                </dl>
              </section>

              {error ? (
                <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">{error}</p>
              ) : null}
            </div>
          ) : step === "offline" && created ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-primary/25 bg-primary-soft/50 p-3">
                <p className="text-xs text-muted-foreground">{t("checkout.transferAmountLabel")}</p>
                <p className="text-2xl font-extrabold tabular-nums text-primary">{formatDZD(created.amount, lang)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("checkout.transferRefLabel")} : <span className="font-mono font-bold text-foreground">EK-{created.id.slice(0, 8).toUpperCase()}</span>
                </p>
              </div>

              <div className="space-y-2">
                <div className="rounded-xl border border-border/70 bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.ripLabel")}</p>
                    <button
                      type="button"
                      onClick={() => copyText(PAYMENT_INFO.rip)}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary-soft px-2 py-1 text-[11px] font-bold text-primary hover:brightness-95"
                    >
                      <Copy className="size-3" /> {t("common.copy")}
                    </button>
                  </div>
                  <p dir="ltr" className="mt-1 font-mono text-sm font-bold tracking-wide">{PAYMENT_INFO.ripDisplay}</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.ccpLabel")}</p>
                    <button
                      type="button"
                      onClick={() => copyText(PAYMENT_INFO.ccp)}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary-soft px-2 py-1 text-[11px] font-bold text-primary hover:brightness-95"
                    >
                      <Copy className="size-3" /> {t("common.copy")}
                    </button>
                  </div>
                  <p dir="ltr" className="mt-1 font-mono text-sm font-bold tracking-wide">{PAYMENT_INFO.ccpDisplay}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-border/70 bg-card p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.accountNameLabel")}</p>
                    <p className="mt-0.5 font-semibold">{PAYMENT_INFO.accountName}</p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-card p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.ccpLabel")}</p>
                    <p className="mt-0.5 font-semibold">{PAYMENT_INFO.bank}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-dashed border-primary/40 bg-card p-3.5">
                <p className="flex items-center gap-1.5 text-sm font-bold">
                  <FileImage className="size-4 text-primary" />
                  {t("checkout.uploadProof")}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{t("checkout.uploadProofHint")}</p>
                <input
                  ref={proofInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setProofFile(f);
                    setError(null);
                  }}
                />
                <div className="mt-2 flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => proofInputRef.current?.click()}>
                    <Upload className="size-3.5" />
                    {proofFile ? t("common.edit") : t("checkout.uploadProof")}
                  </Button>
                  {proofFile ? <span className="truncate text-xs font-semibold text-primary">{proofFile.name}</span> : null}
                </div>
              </div>

              {error ? (
                <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">{error}</p>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <span className="grid size-16 place-items-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                <BadgeCheck className="size-8" />
              </span>
              <p className="text-lg font-extrabold">{t("checkout.pendingTitle")}</p>
              <p className="max-w-sm text-sm text-muted-foreground">{t("checkout.pendingDesc")}</p>
              {created ? (
                <p className="rounded-xl border border-border/70 bg-muted/50 px-3 py-1.5 text-xs">
                  {t("checkout.orderRef")} : <span className="font-mono font-bold">EK-{created.id.slice(0, 8).toUpperCase()}</span>
                </p>
              ) : null}
            </div>
          )}
        </DialogBody>

        {!authRequired ? (
          <DialogFooter>
            {step === "form" ? (
              <>
                <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
                  {t("common.cancel")}
                </Button>
                <Button type="button" variant={selectedMethod.card ? "default" : "gold"} onClick={submit} disabled={submitting} className="min-w-44">
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> {t("checkout.processing")}
                    </>
                  ) : selectedMethod.card ? (
                    <>
                      <Lock className="size-4" /> {t("checkout.payCard", { method: PAYMENT_METHOD_LABELS_I18N[method] })}
                    </>
                  ) : (
                    <>
                      <Receipt className="size-4" /> {t("checkout.continueOffline")}
                    </>
                  )}
                </Button>
              </>
            ) : step === "offline" ? (
              <>
                <Button type="button" variant="ghost" onClick={() => setStep("form")} disabled={uploadingProof}>
                  {t("common.back")}
                </Button>
                <Button type="button" onClick={submitProof} disabled={uploadingProof || !proofFile} className="min-w-44">
                  {uploadingProof ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> {t("checkout.uploading")}
                    </>
                  ) : (
                    <>
                      <Check className="size-4" /> {t("checkout.submitProof")}
                    </>
                  )}
                </Button>
              </>
            ) : (
              <Button type="button" onClick={onClose} className="w-full sm:w-auto">
                {t("checkout.payAnother")}
              </Button>
            )}
          </DialogFooter>
        ) : null}
      </SheetContent>
    </Dialog>
  );
}

/** Card label used inside the pay button — resolved outside components to avoid re-creating the map. */
const PAYMENT_METHOD_LABELS_I18N: Record<PaymentMethod, string> = {
  CIB: "CIB",
  EDAHABIA: "Edahabia",
  BARIDIMOB: "BaridiMob",
  CCP: "CCP",
};
