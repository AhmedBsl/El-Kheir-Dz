"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileImage,
  FileText,
  HandCoins,
  Layers,
  Loader2,
  MapPin,
  PauseCircle,
  PencilLine,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShieldX,
  SquareDashed,
  Star,
  Trash2,
  UserRound,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { RedactTool } from "@/components/admin/redact-tool";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import {
  SPECIALTIES,
  URGENCIES,
  type CaseStatus,
  type MediaKind,
  type Specialty,
  type Urgency,
} from "@/lib/catalog";
import { formatDate, formatDateTime, formatDZD, progressPercent } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { wilayaName } from "@/lib/wilayas";
import { cn } from "@/lib/utils";

export type ReviewCase = {
  id: string;
  code: string;
  status: CaseStatus;
  patientName: string;
  age: number;
  gender: string;
  relation: string | null;
  wilayaCode: number;
  specialty: Specialty;
  hospital: string;
  summary: string;
  urgency: Urgency;
  targetAmount: number;
  verifiedTargetAmount: number | null;
  raisedAmount: number;
  adminEvaluation: string | null;
  adminNote: string | null;
  costItems: { labelFr: string; labelAr: string; amount: number }[];
  submittedAt: string;
  activatedAt: string | null;
  completedAt: string | null;
};

export type ReviewMedia = {
  id: string;
  kind: MediaKind;
  url: string;
  caption: string | null;
  isCover: boolean;
  blurred: boolean;
  redacted: boolean;
};

export type ReviewPayout = {
  id: string;
  amount: number;
  method: string;
  reference: string | null;
  status: "PROCESSING" | "PAID";
  createdAt: string;
  paidAt: string | null;
};

export type ReviewOwner = {
  fullName: string;
  email: string | null;
  phone: string | null;
  organization: string | null;
};

type Action = "SAVE" | "ACTIVATE" | "REQUEST_DOCS" | "REJECT" | "PAUSE" | "COMPLETE";
type ConfirmedAction = Exclude<Action, "SAVE">;

const CONFIRM: Record<ConfirmedAction, { title: TranslationKey; desc: TranslationKey; toast: TranslationKey; danger?: boolean }> = {
  ACTIVATE: { title: "ad.confirmActivate", desc: "ad.activateHint", toast: "ad.activatedToast" },
  REQUEST_DOCS: { title: "ad.requestDocsBtn", desc: "ad.requestDocsHint", toast: "ad.docsRequestedToast" },
  REJECT: { title: "ad.confirmReject", desc: "ad.rejectHint", toast: "ad.rejectedToast", danger: true },
  PAUSE: { title: "ad.confirmPause", desc: "ad.pauseHint", toast: "ad.pausedToast", danger: true },
  COMPLETE: { title: "ad.confirmComplete", desc: "ad.completeHint", toast: "ad.completedToast" },
};

const STATUS_KEYS: Record<CaseStatus, TranslationKey> = {
  PENDING_REVIEW: "status.PENDING_REVIEW",
  CHANGES_REQUESTED: "status.CHANGES_REQUESTED",
  ACTIVE: "status.ACTIVE",
  REJECTED: "status.REJECTED",
  COMPLETED: "status.COMPLETED",
};

const STATUS_VARIANTS: Record<CaseStatus, "info" | "warning" | "success" | "danger" | "gold"> = {
  PENDING_REVIEW: "info",
  CHANGES_REQUESTED: "warning",
  ACTIVE: "success",
  REJECTED: "danger",
  COMPLETED: "gold",
};

const KIND_KEYS: Record<MediaKind, TranslationKey> = {
  PHOTO: "wizard.photoBadge",
  PRESCRIPTION: "wizard.prescriptionBadge",
  INVOICE: "wizard.invoiceBadge",
  LAB: "wizard.labBadge",
  EVALUATION: "patient.evaluationDoc",
  RECOVERY: "patient.recoveryPhoto",
};

const PAYOUT_STATUS_KEY: Record<"PROCESSING" | "PAID", TranslationKey> = {
  PROCESSING: "pd.payoutPROCESSING",
  PAID: "pd.payoutPAID",
};

const IMAGE_RE = /\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i;

function isImageUrl(url: string) {
  return IMAGE_RE.test(url);
}

type CostRow = { labelFr: string; labelAr: string; amount: string };

export function ReviewDesk({
  kase,
  media,
  payouts,
  owner,
}: {
  kase: ReviewCase;
  media: ReviewMedia[];
  payouts: ReviewPayout[];
  owner: ReviewOwner;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();

  const [evaluation, setEvaluation] = useState(kase.adminEvaluation ?? "");
  const [verifiedTarget, setVerifiedTarget] = useState(String(kase.verifiedTargetAmount ?? kase.targetAmount));
  const [urgency, setUrgency] = useState<Urgency>(kase.urgency);
  const [specialty, setSpecialty] = useState<Specialty>(kase.specialty);
  const [note, setNote] = useState(kase.adminNote ?? "");
  const [costs, setCosts] = useState<CostRow[]>(() =>
    kase.costItems.length > 0
      ? kase.costItems.map((c) => ({ labelFr: c.labelFr, labelAr: c.labelAr, amount: String(c.amount) }))
      : [{ labelFr: "", labelAr: "", amount: "" }],
  );

  const [busyAction, setBusyAction] = useState<Action | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmedAction | null>(null);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [redactId, setRedactId] = useState<string | null>(null);
  const [mediaBusyId, setMediaBusyId] = useState<string | null>(null);

  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("");
  const [payRef, setPayRef] = useState("");
  const [payPaid, setPayPaid] = useState(false);
  const [payBusy, setPayBusy] = useState(false);

  const active = media.find((m) => m.id === activeId) ?? null;
  const redactMedia = media.find((m) => m.id === redactId) ?? null;

  const costTotal = useMemo(() => costs.reduce((s, c) => s + (Number(c.amount) || 0), 0), [costs]);
  const targetNum = Number(verifiedTarget) || 0;
  const mismatch = costTotal > 0 && targetNum > 0 && costTotal !== targetNum;
  const pct = progressPercent(kase.raisedAmount, kase.verifiedTargetAmount ?? kase.targetAmount);
  const canPayout = kase.status === "ACTIVE" || kase.status === "COMPLETED" || kase.raisedAmount > 0 || payouts.length > 0;

  function costPayload() {
    return costs
      .filter((c) => c.labelFr.trim() || c.labelAr.trim() || Math.round(Number(c.amount) || 0) > 0)
      .map((c) => ({
        labelFr: c.labelFr.trim() || c.labelAr.trim() || "Frais",
        labelAr: c.labelAr.trim() || c.labelFr.trim() || "مصاريف",
        amount: Math.max(0, Math.round(Number(c.amount) || 0)),
      }));
  }

  function validate(action: Action): boolean {
    if (action === "ACTIVATE") {
      if (!evaluation.trim()) {
        toast.error(t("ad.needEvaluation"));
        return false;
      }
      if (!Number.isFinite(targetNum) || targetNum < 1000) {
        toast.error(t("ad.needTarget"));
        return false;
      }
    }
    if (action === "REQUEST_DOCS" && !note.trim()) {
      toast.error(t("ad.needNote"));
      return false;
    }
    return true;
  }

  function requestAction(action: Action) {
    if (!validate(action)) return;
    if (action === "SAVE") {
      void execute("SAVE");
      return;
    }
    setConfirmAction(action);
  }

  async function execute(action: Action) {
    setConfirmAction(null);
    setBusyAction(action);
    try {
      const res = await fetch(`/api/admin/cases/${kase.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          adminEvaluation: evaluation,
          verifiedTargetAmount: verifiedTarget.trim() === "" ? 0 : Math.round(Number(verifiedTarget) || 0),
          urgency,
          specialty,
          costItems: costPayload(),
          note: note.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        const code = data?.error ?? "";
        if (code === "EVALUATION_REQUIRED") toast.error(t("ad.needEvaluation"));
        else if (code === "NOTE_REQUIRED") toast.error(t("ad.needNote"));
        else toast.error(t("common.error"));
        return;
      }
      if (action === "SAVE") {
        toast.success(t("ad.savedToast"));
      } else {
        toast.success(t(CONFIRM[action].toast));
      }
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setBusyAction(null);
    }
  }

  async function patchMedia(mediaId: string, body: Record<string, unknown>) {
    setMediaBusyId(mediaId);
    try {
      const res = await fetch(`/api/cases/${kase.id}/media`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId, ...body }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setMediaBusyId(null);
    }
  }

  async function submitPayout(e: React.FormEvent) {
    e.preventDefault();
    const amount = Math.round(Number(payAmount) || 0);
    if (amount <= 0 || payMethod.trim().length < 2) {
      toast.error(t("ad.payoutInvalid"));
      return;
    }
    setPayBusy(true);
    try {
      const res = await fetch(`/api/admin/cases/${kase.id}/payouts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, method: payMethod.trim(), reference: payRef.trim(), paid: payPaid }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      toast.success(t("ad.payoutRecorded"));
      setPayAmount("");
      setPayMethod("");
      setPayRef("");
      setPayPaid(false);
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setPayBusy(false);
    }
  }

  const isCompleted = kase.status === "COMPLETED";
  const isActive = kase.status === "ACTIVE";
  const confirmInfo = confirmAction ? CONFIRM[confirmAction] : null;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* ───────────── LEFT: details + media ───────────── */}
      <div className="space-y-5 lg:col-span-7">
        {/* Details */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                <FileText className="size-4" />
              </span>
              {t("ad.detailsTitle")}
            </h2>
            <Badge variant={STATUS_VARIANTS[kase.status]}>{t(STATUS_KEYS[kase.status])}</Badge>
          </div>

          <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <UserRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-[11px] font-semibold text-muted-foreground">{t("wizard.patientName")}</dt>
                <dd className="font-bold">{kase.patientName} · {kase.age} {t("common.years")} · {kase.gender === "F" ? t("wizard.female") : t("wizard.male")}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-[11px] font-semibold text-muted-foreground">{t("ad.region")}</dt>
                <dd className="font-bold">{wilayaName(kase.wilayaCode, lang)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-[11px] font-semibold text-muted-foreground">{t("wizard.hospital")}</dt>
                <dd className="font-bold">{kase.hospital}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-[11px] font-semibold text-muted-foreground">{t("ad.submittedOn")}</dt>
                <dd className="font-bold">{formatDateTime(kase.submittedAt, lang)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <HandCoins className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-[11px] font-semibold text-muted-foreground">{t("ad.targetRequested")}</dt>
                <dd className="font-bold tabular-nums">{formatDZD(kase.targetAmount, lang)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Wallet className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-[11px] font-semibold text-muted-foreground">{t("ad.verifiedTarget")}</dt>
                <dd className="font-bold tabular-nums text-primary">
                  {kase.verifiedTargetAmount != null ? formatDZD(kase.verifiedTargetAmount, lang) : "—"}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2 sm:col-span-2">
              <PencilLine className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-[11px] font-semibold text-muted-foreground">{t("ad.owner")}</dt>
                <dd className="font-bold">
                  {owner.fullName}
                  {owner.organization ? ` · ${owner.organization}` : ""}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {[owner.email, owner.phone].filter(Boolean).join(" · ") || "—"}
                  </span>
                </dd>
              </div>
            </div>
          </dl>

          <div className="mt-4 rounded-2xl bg-muted/40 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t("ad.summaryLabel")}</p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{kase.summary}</p>
          </div>

          {kase.adminNote && !["ACTIVE", "COMPLETED"].includes(kase.status) ? (
            <div className="mt-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">{t("pd.adminNoteTitle")}</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{kase.adminNote}</p>
            </div>
          ) : null}

          <div className="mt-4">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-bold text-muted-foreground">{t("ad.statRaised")}</span>
              <span className="font-extrabold tabular-nums">{formatDZD(kase.raisedAmount, lang)} · {pct}%</span>
            </div>
            <Progress value={pct} className="mt-1.5" shimmer />
          </div>
        </section>

        {/* Media inspector */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
              <Eye className="size-4" />
            </span>
            {t("ad.mediaInspect")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{t("ad.mediaInspectDesc")}</p>

          {media.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-center text-xs text-muted-foreground">
              {t("common.none")}
            </p>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {media.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(m.id)}
                    className="group block w-full overflow-hidden rounded-2xl border border-border/70 bg-muted/30 text-start transition-all hover:border-primary/50 hover:shadow-soft"
                  >
                    <span className="relative block aspect-[4/3] overflow-hidden bg-slate-900/90">
                      {isImageUrl(m.url) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.url} alt={m.caption ?? ""} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                      ) : (
                        <span className="grid size-full place-items-center text-white/70">
                          <FileText className="size-8" />
                        </span>
                      )}
                      <span className="absolute start-1.5 top-1.5 flex flex-wrap gap-1">
                        {m.isCover ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-amber-950">
                            <Star className="size-2.5" />
                            {t("wizard.cover")}
                          </span>
                        ) : null}
                        {m.redacted ? (
                          <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-white">{t("ad.redactedBadge")}</span>
                        ) : m.blurred ? (
                          <span className="rounded-full bg-sky-500 px-1.5 py-0.5 text-[9px] font-bold text-white">{t("ad.blurredBadge")}</span>
                        ) : null}
                      </span>
                    </span>
                    <span className="block px-2.5 py-2">
                      <span className="block text-[11px] font-bold">{t(KIND_KEYS[m.kind])}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">{m.caption || "—"}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Payouts */}
        {canPayout ? (
          <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <span className="grid size-9 place-items-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <HandCoins className="size-4" />
                </span>
                {t("ad.payoutTitle")}
              </h2>
              <Badge variant="muted">{t("ad.payoutRaisedSoFar", { amount: formatDZD(kase.raisedAmount, lang) })}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{t("ad.payoutDesc")}</p>

            {payouts.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                {t("ad.payoutEmpty")}
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {payouts.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-muted/30 p-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "grid size-8 place-items-center rounded-xl",
                          p.status === "PAID" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
                        )}
                      >
                        {p.status === "PAID" ? <CheckCircle2 className="size-4" /> : <Clock className="size-4" />}
                      </span>
                      <div>
                        <p className="text-sm font-extrabold tabular-nums">{formatDZD(p.amount, lang)}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {p.method}
                          {p.reference ? ` · ${p.reference}` : ""} · {formatDate(p.paidAt ?? p.createdAt, lang)}
                        </p>
                      </div>
                    </div>
                    <Badge variant={p.status === "PAID" ? "success" : "warning"}>{t(PAYOUT_STATUS_KEY[p.status])}</Badge>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={submitPayout} className="mt-4 grid gap-3 rounded-2xl border border-border/70 bg-muted/30 p-3.5 sm:grid-cols-2">
              <div>
                <Label htmlFor="po-amount" className="mb-1.5">{t("ad.payoutAmount")}</Label>
                <Input
                  id="po-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1000}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="0"
                  className="h-10 tabular-nums"
                />
              </div>
              <div>
                <Label htmlFor="po-method" className="mb-1.5">{t("ad.payoutMethod")}</Label>
                <Input
                  id="po-method"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  placeholder="CCP / BaridiMob / Virement"
                  className="h-10"
                  maxLength={80}
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="po-ref" className="mb-1.5">
                  {t("ad.payoutRef")} <span className="text-xs font-normal text-muted-foreground">({t("common.optional")})</span>
                </Label>
                <Input
                  id="po-ref"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="EK-PAY-…"
                  className="h-10"
                  maxLength={120}
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold sm:col-span-2">
                <input type="checkbox" checked={payPaid} onChange={(e) => setPayPaid(e.target.checked)} className="size-4 accent-emerald-600" />
                {t("ad.payoutMarkPaid")}
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" className="w-full" disabled={payBusy}>
                  {payBusy ? <Loader2 className="size-4 animate-spin" /> : <ReceiptText className="size-4" />}
                  {t("ad.payoutRecord")}
                </Button>
              </div>
            </form>
          </section>
        ) : null}
      </div>

      {/* ───────────── RIGHT: evaluation + costs + actions ───────────── */}
      <div className="space-y-5 lg:col-span-5">
        {/* Evaluation */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <BadgeCheck className="size-4" />
            </span>
            {t("ad.evaluationTitle")}
          </h2>
          <div className="mt-4 space-y-4">
            <div>
              <Label htmlFor="rv-eval" className="mb-1.5">{t("ad.evaluationLabel")}</Label>
              <Textarea
                id="rv-eval"
                value={evaluation}
                onChange={(e) => setEvaluation(e.target.value)}
                placeholder={t("ad.evaluationPh")}
                rows={5}
                maxLength={4000}
                disabled={isCompleted}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">{t("ad.evaluationHint")}</p>
            </div>

            <div>
              <Label htmlFor="rv-target" className="mb-1.5">{t("ad.verifiedTarget")}</Label>
              <Input
                id="rv-target"
                type="number"
                inputMode="numeric"
                min={1000}
                step={1000}
                value={verifiedTarget}
                onChange={(e) => setVerifiedTarget(e.target.value)}
                className="h-11 tabular-nums"
                disabled={isCompleted}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">{t("ad.verifiedTargetHint")}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="rv-urgency" className="mb-1.5">{t("ad.urgency")}</Label>
                <Select id="rv-urgency" value={urgency} onChange={(e) => setUrgency(e.target.value as Urgency)} className="h-11" disabled={isCompleted}>
                  {URGENCIES.map((u) => (
                    <option key={u.value} value={u.value}>{t(`urgency.${u.value}`)}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="rv-specialty" className="mb-1.5">{t("ad.specialty")}</Label>
                <Select id="rv-specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value as Specialty)} className="h-11" disabled={isCompleted}>
                  {SPECIALTIES.map((s) => (
                    <option key={s.value} value={s.value}>{t(`specialty.${s.value}`)}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </section>

        {/* Cost breakdown */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-amber-500/14 text-amber-600 dark:text-amber-400">
              <Layers className="size-4" />
            </span>
            {t("ad.costTitle")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{t("ad.costHint")}</p>

          <div className="mt-3 space-y-2.5">
            {costs.map((c, i) => (
              <div key={i} className="grid gap-1.5 rounded-2xl border border-border/70 bg-muted/30 p-2.5 sm:grid-cols-[1fr_1fr_7rem_auto] sm:items-center">
                <Input
                  aria-label={t("ad.costLabelFr")}
                  value={c.labelFr}
                  onChange={(e) => setCosts((prev) => prev.map((x, xi) => (xi === i ? { ...x, labelFr: e.target.value } : x)))}
                  placeholder={t("ad.costLabelFr")}
                  className="h-9 text-xs"
                  maxLength={120}
                  disabled={isCompleted}
                />
                <Input
                  aria-label={t("ad.costLabelAr")}
                  dir="rtl"
                  value={c.labelAr}
                  onChange={(e) => setCosts((prev) => prev.map((x, xi) => (xi === i ? { ...x, labelAr: e.target.value } : x)))}
                  placeholder={t("ad.costLabelAr")}
                  className="h-9 text-xs"
                  maxLength={120}
                  disabled={isCompleted}
                />
                <Input
                  aria-label={t("ad.costAmount")}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1000}
                  value={c.amount}
                  onChange={(e) => setCosts((prev) => prev.map((x, xi) => (xi === i ? { ...x, amount: e.target.value } : x)))}
                  placeholder={t("ad.costAmount")}
                  className="h-9 text-end text-xs tabular-nums"
                  disabled={isCompleted}
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  title={t("ad.costRemove")}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setCosts((prev) => (prev.length > 1 ? prev.filter((_, xi) => xi !== i) : [{ labelFr: "", labelAr: "", amount: "" }]))}
                  disabled={isCompleted}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-2.5"
            onClick={() => setCosts((prev) => [...prev, { labelFr: "", labelAr: "", amount: "" }])}
            disabled={isCompleted || costs.length >= 12}
          >
            <Plus className="size-3.5" />
            {t("ad.costAdd")}
          </Button>

          <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-3 text-sm">
            <span className="font-bold text-muted-foreground">{t("ad.costTotal")}</span>
            <span className="font-extrabold tabular-nums">{formatDZD(costTotal, lang)}</span>
          </div>
          {mismatch ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              {t("ad.costMismatch")}
            </p>
          ) : null}
        </section>

        {/* Actions */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <span className="grid size-9 place-items-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
              <ShieldCheck className="size-4" />
            </span>
            {t("ad.actionsTitle")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{t("ad.actionsDesc")}</p>

          <div className="mt-4">
            <Label htmlFor="rv-note" className="mb-1.5">{t("ad.noteLabel")}</Label>
            <Textarea
              id="rv-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("ad.notePh")}
              rows={3}
              maxLength={2000}
            />
          </div>

          <div className="mt-4 space-y-2.5">
            <Button type="button" variant="outline" className="w-full" onClick={() => requestAction("SAVE")} disabled={busyAction !== null}>
              {busyAction === "SAVE" ? <Loader2 className="size-4 animate-spin" /> : <PencilLine className="size-4" />}
              {t("ad.saveEvaluation")}
            </Button>

            {!isCompleted && !isActive ? (
              <>
                <Button type="button" variant="gold" className="w-full" onClick={() => requestAction("ACTIVATE")} disabled={busyAction !== null}>
                  {busyAction === "ACTIVATE" ? <Loader2 className="size-4 animate-spin" /> : <BadgeCheck className="size-4" />}
                  {t("ad.activateBtn")}
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">{t("ad.activateHint")}</p>

                <div className="my-1 border-t border-border/70" />

                <Button type="button" variant="outline" className="w-full" onClick={() => requestAction("REQUEST_DOCS")} disabled={busyAction !== null}>
                  {busyAction === "REQUEST_DOCS" ? <Loader2 className="size-4 animate-spin" /> : <FileImage className="size-4" />}
                  {t("ad.requestDocsBtn")}
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">{t("ad.requestDocsHint")}</p>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-red-500/40 text-red-600 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400"
                  onClick={() => requestAction("REJECT")}
                  disabled={busyAction !== null}
                >
                  {busyAction === "REJECT" ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
                  {t("ad.rejectBtn")}
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">{t("ad.rejectHint")}</p>
              </>
            ) : null}

            {isActive ? (
              <>
                <div className="my-1 border-t border-border/70" />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-amber-500/40 text-amber-700 hover:bg-amber-500/10 hover:text-amber-700 dark:text-amber-400"
                  onClick={() => requestAction("PAUSE")}
                  disabled={busyAction !== null}
                >
                  {busyAction === "PAUSE" ? <Loader2 className="size-4 animate-spin" /> : <PauseCircle className="size-4" />}
                  {t("ad.pauseBtn")}
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">{t("ad.pauseHint")}</p>

                <Button type="button" className="w-full" onClick={() => requestAction("COMPLETE")} disabled={busyAction !== null}>
                  {busyAction === "COMPLETE" ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                  {t("ad.completeBtn")}
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">{t("ad.completeHint")}</p>
              </>
            ) : null}

            {isCompleted ? (
              <p className="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-4" />
                {t("status.COMPLETED")}
              </p>
            ) : null}
          </div>

          {kase.activatedAt && !isCompleted ? (
            <p className="mt-4 text-center text-[11px] text-muted-foreground">
              {t("ad.submittedOn")} · {formatDateTime(kase.activatedAt, lang)}
            </p>
          ) : null}
        </section>
      </div>

      {/* ───────────── Lightbox ───────────── */}
      <Dialog open={active !== null} onOpenChange={(o) => { if (!o) setActiveId(null); }}>
        <DialogContent className="max-w-4xl">
          {active ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <FileText className="size-5 text-primary" />
                  {t(KIND_KEYS[active.kind])}
                  {active.redacted ? <Badge variant="success">{t("ad.redactedBadge")}</Badge> : null}
                  {active.blurred ? <Badge variant="info">{t("ad.blurredBadge")}</Badge> : null}
                  {!active.redacted && !active.blurred ? <Badge variant="muted">{t("ad.originalBadge")}</Badge> : null}
                </DialogTitle>
                <DialogDescription>{active.caption || t("ad.mediaInspectDesc")}</DialogDescription>
              </DialogHeader>
              <DialogBody className="space-y-4">
                <div className="overflow-hidden rounded-2xl border border-border bg-slate-950">
                  {isImageUrl(active.url) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={active.url} alt={active.caption ?? ""} className="mx-auto max-h-[60vh] w-auto max-w-full object-contain" />
                  ) : (
                    <div className="grid place-items-center gap-3 p-10 text-white/80">
                      <FileText className="size-14" />
                      <Button asChild variant="secondary" size="sm">
                        <a href={active.url} target="_blank" rel="noreferrer">{t("common.open")}</a>
                      </Button>
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="lb-kind" className="mb-1.5">{t("wizard.step3")}</Label>
                    <Select
                      id="lb-kind"
                      value={active.kind}
                      onChange={(e) => void patchMedia(active.id, { kind: e.target.value })}
                      disabled={mediaBusyId === active.id}
                      className="h-10"
                    >
                      {(Object.keys(KIND_KEYS) as MediaKind[]).map((k) => (
                        <option key={k} value={k}>{t(KIND_KEYS[k])}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    {!active.isCover ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void patchMedia(active.id, { isCover: true })}
                        disabled={mediaBusyId === active.id}
                      >
                        {mediaBusyId === active.id ? <Loader2 className="size-3.5 animate-spin" /> : <Star className="size-3.5" />}
                        {t("wizard.setCover")}
                      </Button>
                    ) : (
                      <Badge variant="gold" className="h-8 px-3">
                        <Star className="size-3" />
                        {t("wizard.cover")}
                      </Badge>
                    )}
                    {isImageUrl(active.url) ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setRedactId(active.id);
                          setActiveId(null);
                        }}
                      >
                        <SquareDashed className="size-3.5" />
                        {t("ad.redactTool")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </DialogBody>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setActiveId(null)}>
                  {t("common.close")}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <RedactTool
        caseId={kase.id}
        media={redactMedia ? { id: redactMedia.id, url: redactMedia.url, kind: redactMedia.kind } : null}
        open={redactMedia !== null}
        onOpenChange={(o) => {
          if (!o) setRedactId(null);
        }}
      />

      {/* ───────────── Confirm dialog ───────────── */}
      <Dialog open={confirmAction !== null} onOpenChange={(o) => { if (!o && busyAction === null) setConfirmAction(null); }}>
        <DialogContent className="max-w-md">
          {confirmInfo ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {confirmAction === "REJECT" ? (
                    <ShieldX className="size-5 text-red-500" />
                  ) : confirmAction === "PAUSE" ? (
                    <PauseCircle className="size-5 text-amber-500" />
                  ) : (
                    <ShieldCheck className="size-5 text-primary" />
                  )}
                  {t(confirmInfo.title)}
                </DialogTitle>
                <DialogDescription>{t(confirmInfo.desc)}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setConfirmAction(null)} disabled={busyAction !== null}>
                  {t("common.cancel")}
                </Button>
                <Button
                  type="button"
                  variant={confirmInfo.danger ? "destructive" : "default"}
                  onClick={() => { if (confirmAction) void execute(confirmAction); }}
                  disabled={busyAction !== null}
                >
                  {busyAction !== null ? <Loader2 className="size-4 animate-spin" /> : null}
                  {t("common.confirm")}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
