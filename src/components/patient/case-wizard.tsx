"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileImage,
  FileText,
  FlaskConical,
  ImagePlus,
  Info,
  Loader2,
  ReceiptText,
  ScanFace,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { BlurTool } from "@/components/patient/blur-tool";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { SPECIALTIES, URGENCIES } from "@/lib/catalog";
import { formatDZD } from "@/lib/format";
import { WILAYAS, wilayaName } from "@/lib/wilayas";
import { cn } from "@/lib/utils";

type UploadKind = "PHOTO" | "PRESCRIPTION" | "INVOICE" | "LAB";
type WizardSpecialty = (typeof SPECIALTIES)[number]["value"];
type WizardUrgency = (typeof URGENCIES)[number]["value"];

export type WizardExistingMedia = {
  id: string;
  kind: string;
  url: string;
  caption: string | null;
  isCover: boolean;
  blurred: boolean;
};

export type WizardExistingCase = {
  id: string;
  patientName: string;
  age: number;
  gender: string;
  relation: string | null;
  wilayaCode: number;
  specialty: string;
  hospital: string;
  summary: string;
  urgency: string;
  targetAmount: number;
  costItems: { labelFr: string; labelAr: string; amount: number }[];
};

type PendingFile = {
  uid: string;
  kind: UploadKind;
  file: File;
  previewUrl: string | null;
  url: string | null;
  key: string | null;
  caption: string;
  isCover: boolean;
  blurred: boolean;
  uploading: boolean;
  failed: boolean;
};

const COST_KEYS = ["wizard.costSurgery", "wizard.costMeds", "wizard.costStay", "wizard.costOther"] as const;

const DEFAULT_COSTS: { labelFr: string; labelAr: string }[] = [
  { labelFr: "Frais de chirurgie", labelAr: "مصاريف الجراحة" },
  { labelFr: "Médicaments", labelAr: "الأدوية" },
  { labelFr: "Séjour hospitalier", labelAr: "الإقامة الاستشفائية" },
  { labelFr: "Autres frais", labelAr: "مصاريف أخرى" },
];

const KIND_META: Record<UploadKind, { icon: typeof ImagePlus; key: "PHOTO" | "PRESCRIPTION" | "INVOICE" | "LAB" }> = {
  PHOTO: { icon: ImagePlus, key: "PHOTO" },
  PRESCRIPTION: { icon: FileText, key: "PRESCRIPTION" },
  INVOICE: { icon: ReceiptText, key: "INVOICE" },
  LAB: { icon: FlaskConical, key: "LAB" },
};

type KindBadgeKey = "wizard.photoBadge" | "wizard.prescriptionBadge" | "wizard.invoiceBadge" | "wizard.labBadge";

const KIND_BADGE_KEY: Record<string, KindBadgeKey> = {
  PHOTO: "wizard.photoBadge",
  PRESCRIPTION: "wizard.prescriptionBadge",
  INVOICE: "wizard.invoiceBadge",
  LAB: "wizard.labBadge",
};

let seq = 0;
function nextUid() {
  seq += 1;
  return `f${Date.now().toString(36)}-${seq}`;
}

export function CaseWizard({
  existing,
  existingMedia = [],
  cancelHref = "/dashboard/patient",
}: {
  existing?: WizardExistingCase;
  existingMedia?: WizardExistingMedia[];
  cancelHref?: string;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const isEdit = Boolean(existing);

  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Step 1 — patient
  const [patientName, setPatientName] = useState(existing?.patientName ?? "");
  const [age, setAge] = useState(existing ? String(existing.age) : "");
  const [gender, setGender] = useState<"M" | "F">(existing?.gender === "F" ? "F" : "M");
  const [relation, setRelation] = useState(existing?.relation ?? "");
  const [wilayaCode, setWilayaCode] = useState(existing ? String(existing.wilayaCode) : "");

  // Step 2 — medical
  const [specialty, setSpecialty] = useState<WizardSpecialty>((existing?.specialty as WizardSpecialty) ?? "SURGERY");
  const [hospital, setHospital] = useState(existing?.hospital ?? "");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [urgency, setUrgency] = useState<WizardUrgency>((existing?.urgency as WizardUrgency) ?? "NORMAL");
  const [targetAmount, setTargetAmount] = useState(existing ? String(existing.targetAmount) : "");
  const [costs, setCosts] = useState<{ labelFr: string; labelAr: string; amount: string }[]>(() => {
    if (existing?.costItems?.length) {
      return existing.costItems.map((it, i) => ({
        labelFr: it.labelFr || DEFAULT_COSTS[i]?.labelFr || "Frais",
        labelAr: it.labelAr || DEFAULT_COSTS[i]?.labelAr || "مصاريف",
        amount: it.amount ? String(it.amount) : "",
      }));
    }
    return DEFAULT_COSTS.map((c) => ({ ...c, amount: "" }));
  });

  // Step 3 — documents
  const [existingFiles, setExistingFiles] = useState<WizardExistingMedia[]>(existingMedia);
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Privacy blur tool queue
  const [blurQueue, setBlurQueue] = useState<File[]>([]);
  const blurHandledRef = useRef(false);
  const blurCurrent = blurQueue[0] ?? null;
  useEffect(() => {
    blurHandledRef.current = false;
  }, [blurCurrent]);

  const inputRefs = {
    PHOTO: useRef<HTMLInputElement | null>(null),
    PRESCRIPTION: useRef<HTMLInputElement | null>(null),
    INVOICE: useRef<HTMLInputElement | null>(null),
    LAB: useRef<HTMLInputElement | null>(null),
  };

  const costSum = useMemo(() => costs.reduce((s, c) => s + (Number(c.amount) || 0), 0), [costs]);

  const hasCover =
    existingFiles.some((m) => m.isCover) || pending.some((f) => f.isCover);

  async function uploadOne(uid: string, file: File) {
    setPending((prev) => prev.map((f) => (f.uid === uid ? { ...f, uploading: true, failed: false } : f)));
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "cases");
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as { file?: { url: string; key: string } } | null;
      if (!res.ok || !data?.file) {
        setPending((prev) => prev.map((f) => (f.uid === uid ? { ...f, uploading: false, failed: true } : f)));
        toast.error(t("common.error"));
        return;
      }
      const fileInfo = data.file;
      setPending((prev) =>
        prev.map((f) => (f.uid === uid ? { ...f, uploading: false, url: fileInfo.url, key: fileInfo.key } : f)),
      );
    } catch {
      setPending((prev) => prev.map((f) => (f.uid === uid ? { ...f, uploading: false, failed: true } : f)));
      toast.error(t("common.networkError"));
    }
  }

  function addFile(file: File, kind: UploadKind, previewUrl: string | null, blurred: boolean) {
    const uid = nextUid();
    setPending((prev) => {
      const coverTaken = existingFiles.some((m) => m.isCover) || prev.some((f) => f.isCover);
      const item: PendingFile = {
        uid,
        kind,
        file,
        previewUrl,
        url: null,
        key: null,
        caption: "",
        isCover: kind === "PHOTO" && !coverTaken,
        blurred,
        uploading: true,
        failed: false,
      };
      return [...prev, item];
    });
    void uploadOne(uid, file);
  }

  function onPick(kind: UploadKind, list: FileList | null) {
    if (!list || list.length === 0) return;
    const files = Array.from(list);
    if (kind === "PHOTO") {
      setBlurQueue((q) => [...q, ...files]);
    } else {
      for (const f of files) addFile(f, kind, null, false);
    }
  }

  function advanceBlur(res: { file: File; blurred: boolean; previewUrl: string } | null) {
    const current = blurQueue[0];
    if (!current) return;
    if (res) {
      addFile(res.file, "PHOTO", res.previewUrl, res.blurred);
    } else {
      addFile(current, "PHOTO", URL.createObjectURL(current), false);
    }
    setBlurQueue((q) => q.slice(1));
  }

  function setPendingCover(uid: string) {
    setPending((prev) => prev.map((f) => ({ ...f, isCover: f.uid === uid })));
    setExistingFiles((prev) => prev.map((m) => ({ ...m, isCover: false })));
  }

  async function setExistingCover(mediaId: string) {
    if (!existing) return;
    try {
      const res = await fetch(`/api/cases/${existing.id}/media`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId, isCover: true }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      setExistingFiles((prev) => prev.map((m) => ({ ...m, isCover: m.id === mediaId })));
      setPending((prev) => prev.map((f) => ({ ...f, isCover: false })));
    } catch {
      toast.error(t("common.networkError"));
    }
  }

  async function removeExisting(mediaId: string) {
    if (!existing) return;
    setRemovingId(mediaId);
    try {
      const res = await fetch(`/api/cases/${existing.id}/media`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId, remove: true }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      setExistingFiles((prev) => prev.filter((m) => m.id !== mediaId));
      toast.success(t("wizard.fileDeleted"));
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setRemovingId(null);
    }
  }

  function removePending(uid: string) {
    setPending((prev) => {
      const target = prev.find((f) => f.uid === uid);
      const rest = prev.filter((f) => f.uid !== uid);
      if (target?.isCover) {
        const fallback = rest.find((f) => f.kind === "PHOTO");
        if (fallback && !existingFiles.some((m) => m.isCover)) {
          return rest.map((f) => (f.uid === fallback.uid ? { ...f, isCover: true } : f));
        }
      }
      return rest;
    });
  }

  const hasKind = (kind: UploadKind) =>
    existingFiles.some((m) => m.kind === kind) || pending.some((f) => f.kind === kind);

  const pendingBusy = pending.some((f) => f.uploading);
  const pendingFailed = pending.some((f) => f.failed);

  function validateStep(s: number): boolean {
    setError(null);
    if (s === 0) {
      if (patientName.trim().length < 2 || !wilayaCode) {
        setError(t("wizard.validationRequired"));
        return false;
      }
      const a = Number(age);
      if (age.trim() === "" || !Number.isInteger(a) || a < 0 || a > 120) {
        setError(t("wizard.ageInvalid"));
        return false;
      }
    }
    if (s === 1) {
      if (!specialty || !hospital.trim() || summary.trim().length < 20 || !targetAmount) {
        setError(t("wizard.validationRequired"));
        return false;
      }
      const target = Number(targetAmount);
      if (!Number.isFinite(target) || target < 1000) {
        setError(t("wizard.targetInvalid"));
        return false;
      }
    }
    if (s === 2) {
      if (pendingBusy) {
        setError(t("wizard.uploading"));
        return false;
      }
      if (pendingFailed) {
        setError(t("common.error"));
        return false;
      }
      if (!hasKind("PHOTO")) {
        setError(t("wizard.needPhoto"));
        return false;
      }
      if (!hasKind("INVOICE")) {
        setError(t("wizard.needInvoice"));
        return false;
      }
      if (!hasKind("PRESCRIPTION")) {
        setError(t("wizard.needPrescription"));
        return false;
      }
    }
    return true;
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(3, s + 1));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goPrev() {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function jumpTo(s: number) {
    if (s >= step) return;
    setError(null);
    setStep(s);
  }

  async function submit() {
    if (!validateStep(0)) {
      setStep(0);
      return;
    }
    if (!validateStep(1)) {
      setStep(1);
      return;
    }
    if (!validateStep(2)) {
      setStep(2);
      return;
    }
    if (!existing && pendingFailed) {
      setStep(2);
      return;
    }

    setBusy(true);
    try {
      const payload = {
        patientName: patientName.trim(),
        age: Number(age),
        gender,
        relation: relation.trim(),
        wilayaCode: Number(wilayaCode),
        specialty,
        hospital: hospital.trim(),
        summary: summary.trim(),
        urgency,
        targetAmount: Number(targetAmount),
        costItems: costs
          .map((c, i) => ({
            labelFr: (i < DEFAULT_COSTS.length ? DEFAULT_COSTS[i].labelFr : c.labelFr).trim() || "Frais",
            labelAr: (i < DEFAULT_COSTS.length ? DEFAULT_COSTS[i].labelAr : c.labelAr).trim() || "مصاريف",
            amount: Math.max(0, Math.round(Number(c.amount) || 0)),
          }))
          .filter((c) => c.amount > 0),
      };

      let caseId: string;
      if (existing) {
        const res = await fetch(`/api/cases/${existing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => null)) as { case?: { id: string }; error?: string } | null;
        if (!res.ok || !data?.case) {
          setError(mapError(data?.error));
          return;
        }
        caseId = data.case.id;
      } else {
        const res = await fetch("/api/cases", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => null)) as { case?: { id: string }; error?: string } | null;
        if (!res.ok || !data?.case) {
          setError(mapError(data?.error));
          return;
        }
        caseId = data.case.id;
      }

      // Attach newly uploaded media (existing ones were already persisted in edit mode).
      const ready = pending.filter((f) => f.url);
      let mediaFailed = false;
      for (const f of ready) {
        const res = await fetch(`/api/cases/${caseId}/media`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: f.kind,
            url: f.url,
            storageKey: f.key,
            caption: f.caption.trim() || null,
            isCover: f.isCover,
            blurred: f.blurred,
          }),
        });
        if (!res.ok) mediaFailed = true;
      }

      if (mediaFailed) {
        toast.error(t("common.error"));
      }
      toast.success(existing ? t("wizard.resubmittedToast") : t("wizard.submittedToast"));
      router.push("/dashboard/patient");
      router.refresh();
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  function mapError(code: string | undefined): string {
    switch (code) {
      case "CASE_LOCKED":
        return t("common.error");
      case "PATIENT_ONLY":
        return t("common.error");
      default:
        return t("common.error");
    }
  }

  const steps = [t("wizard.step1"), t("wizard.step2"), t("wizard.step3"), t("wizard.step4")];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5">
        <Button asChild variant="ghost" size="sm" className="mb-3 -ms-2 text-muted-foreground">
          <Link href={cancelHref}>
            <ArrowLeft className="size-4 rtl:rotate-180" />
            {t("common.back")}
          </Link>
        </Button>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {isEdit ? t("wizard.editTitle") : t("wizard.title")}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {isEdit ? t("wizard.editSubtitle") : t("wizard.subtitle")}
        </p>
      </div>

      {/* Stepper */}
      <ol className="mb-5 grid grid-cols-4 gap-1.5 sm:gap-2">
        {steps.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => jumpTo(i)}
                disabled={i >= step}
                className={cn(
                  "flex w-full flex-col items-center gap-1 rounded-2xl border px-1.5 py-2.5 text-center transition-colors sm:flex-row sm:justify-center sm:gap-2 sm:px-2",
                  active && "border-primary bg-primary-soft text-primary shadow-[0_0_0_1px_var(--color-primary)]",
                  done && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                  !active && !done && "border-border bg-card text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                    active && "bg-primary text-primary-foreground",
                    done && "bg-emerald-500 text-white",
                    !active && !done && "bg-secondary text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : i + 1}
                </span>
                <span className="text-[11px] font-bold leading-tight sm:text-xs">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
        {/* STEP 1 — PATIENT */}
        {step === 0 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-extrabold">{t("wizard.step1Title")}</h2>
              <p className="text-xs text-muted-foreground">{t("wizard.step1Desc")}</p>
            </div>

            <div>
              <Label htmlFor="wz-name" className="mb-1.5">{t("wizard.patientName")}</Label>
              <Input
                id="wz-name"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder={t("wizard.patientNamePh")}
                className="h-11"
                maxLength={120}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="wz-age" className="mb-1.5">{t("wizard.age")}</Label>
                <Input
                  id="wz-age"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder={t("wizard.agePh")}
                  className="h-11"
                />
              </div>
              <div>
                <Label htmlFor="wz-gender" className="mb-1.5">{t("wizard.gender")}</Label>
                <Select
                  id="wz-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value === "F" ? "F" : "M")}
                  className="h-11"
                >
                  <option value="M">{t("wizard.male")}</option>
                  <option value="F">{t("wizard.female")}</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="wz-wilaya" className="mb-1.5">{t("wizard.wilaya")}</Label>
                <Select
                  id="wz-wilaya"
                  value={wilayaCode}
                  onChange={(e) => setWilayaCode(e.target.value)}
                  className="h-11"
                >
                  <option value="">{t("wizard.wilayaPh")}</option>
                  {WILAYAS.map((w) => (
                    <option key={w.code} value={w.code}>
                      {String(w.code).padStart(2, "0")} — {wilayaName(w.code, lang)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="wz-relation" className="mb-1.5">
                {t("wizard.relation")}
                <span className="text-xs font-normal text-muted-foreground">({t("common.optional")})</span>
              </Label>
              <Input
                id="wz-relation"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder={t("wizard.relationPh")}
                className="h-11"
                maxLength={80}
              />
            </div>
          </div>
        ) : null}

        {/* STEP 2 — MEDICAL */}
        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-extrabold">{t("wizard.step2Title")}</h2>
              <p className="text-xs text-muted-foreground">{t("wizard.step2Desc")}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="wz-specialty" className="mb-1.5">{t("wizard.specialty")}</Label>
                <Select
                  id="wz-specialty"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value as WizardSpecialty)}
                  className="h-11"
                >
                  {SPECIALTIES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {t(`specialty.${s.value}` as const)}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="wz-hospital" className="mb-1.5">{t("wizard.hospital")}</Label>
                <Input
                  id="wz-hospital"
                  value={hospital}
                  onChange={(e) => setHospital(e.target.value)}
                  placeholder={t("wizard.hospitalPh")}
                  className="h-11"
                  maxLength={160}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="wz-summary" className="mb-1.5">{t("wizard.summary")}</Label>
              <Textarea
                id="wz-summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={t("wizard.summaryPh")}
                rows={5}
                maxLength={4000}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">{t("wizard.summaryHint")}</p>
            </div>

            <div>
              <Label className="mb-1.5">{t("wizard.urgency")}</Label>
              <div className="grid gap-2 sm:grid-cols-3">
                {URGENCIES.map((u) => {
                  const active = urgency === u.value;
                  return (
                    <button
                      key={u.value}
                      type="button"
                      onClick={() => setUrgency(u.value)}
                      className={cn(
                        "rounded-2xl border p-3 text-start text-xs transition-all",
                        active
                          ? "border-primary bg-primary-soft shadow-[0_0_0_1px_var(--color-primary)]"
                          : "border-border bg-card hover:border-primary/40 hover:bg-accent/40",
                      )}
                    >
                      <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold", u.tone)}>
                        {t(`urgency.${u.value}`)}
                      </span>
                      <span className="mt-1.5 block text-[11px] leading-snug text-muted-foreground">
                        {t(`urgency.${u.value}.desc`)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="wz-target" className="mb-1.5">{t("wizard.targetAmount")}</Label>
              <Input
                id="wz-target"
                type="number"
                inputMode="numeric"
                min={1000}
                step={1000}
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder={t("wizard.targetAmountPh")}
                className="h-11"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">{t("wizard.targetAmountHint")}</p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/40 p-3.5">
              <p className="text-sm font-bold">{t("wizard.costTitle")}</p>
              <p className="text-xs text-muted-foreground">{t("wizard.costDesc")}</p>
              <div className="mt-3 space-y-2">
                {costs.map((c, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <label htmlFor={`wz-cost-${i}`} className="min-w-0 flex-1 truncate text-xs font-semibold">
                      {i < COST_KEYS.length ? t(COST_KEYS[i]) : c.labelFr}
                    </label>
                    <Input
                      id={`wz-cost-${i}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1000}
                      value={c.amount}
                      onChange={(e) =>
                        setCosts((prev) => prev.map((x, xi) => (xi === i ? { ...x, amount: e.target.value } : x)))
                      }
                      placeholder="0"
                      className="h-9 w-36 text-end tabular-nums"
                    />
                    <span className="w-8 text-xs text-muted-foreground">{t("common.currency")}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 text-sm">
                <span className="font-bold text-muted-foreground">{t("wizard.costSum")}</span>
                <span className="font-extrabold tabular-nums">{formatDZD(costSum, lang)}</span>
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-[11px] text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                {t("wizard.costEditHint")}
              </p>
            </div>
          </div>
        ) : null}

        {/* STEP 3 — DOCUMENTS */}
        {step === 2 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-extrabold">{t("wizard.step3Title")}</h2>
              <p className="text-xs text-muted-foreground">{t("wizard.step3Desc")}</p>
            </div>

            {existingFiles.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {t("wizard.existingFiles")} ({existingFiles.length})
                </p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {existingFiles.map((m) => (
                    <li key={m.id} className="flex items-center gap-2.5 rounded-2xl border border-border/70 bg-muted/30 p-2">
                      <a href={m.url} target="_blank" rel="noreferrer" className="size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-card">
                        {m.kind === "PHOTO" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.url} alt={m.caption ?? ""} className="size-full object-cover" />
                        ) : (
                          <span className="grid size-full place-items-center text-muted-foreground">
                            <FileText className="size-5" />
                          </span>
                        )}
                      </a>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold">{t(KIND_BADGE_KEY[m.kind] ?? "wizard.photoBadge")}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{m.caption || "—"}</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {m.isCover ? (
                            <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {t("wizard.cover")}
                            </span>
                          ) : null}
                          {m.blurred ? (
                            <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              {t("wizard.blurApplied")}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {!m.isCover && m.kind === "PHOTO" ? (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            title={t("wizard.setCover")}
                            onClick={() => void setExistingCover(m.id)}
                          >
                            <Star className="size-4" />
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          title={t("wizard.deleteFile")}
                          className="text-muted-foreground hover:text-destructive"
                          disabled={removingId === m.id}
                          onClick={() => void removeExisting(m.id)}
                        >
                          {removingId === m.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {(["PHOTO", "PRESCRIPTION", "INVOICE", "LAB"] as UploadKind[]).map((kind) => {
              const Icon = KIND_META[kind].icon;
              const titleKey = {
                PHOTO: "wizard.uploadsTitle",
                PRESCRIPTION: "wizard.uploadsPrescriptions",
                INVOICE: "wizard.uploadsInvoices",
                LAB: "wizard.uploadsLabs",
              }[kind] as "wizard.uploadsTitle" | "wizard.uploadsPrescriptions" | "wizard.uploadsInvoices" | "wizard.uploadsLabs";
              const descKey = {
                PHOTO: "wizard.uploadsPhotosDesc",
                PRESCRIPTION: "wizard.uploadsPrescriptionsDesc",
                INVOICE: "wizard.uploadsInvoicesDesc",
                LAB: "wizard.uploadsLabsDesc",
              }[kind] as "wizard.uploadsPhotosDesc" | "wizard.uploadsPrescriptionsDesc" | "wizard.uploadsInvoicesDesc" | "wizard.uploadsLabsDesc";
              const btnKey = {
                PHOTO: "wizard.uploadsPhotos",
                PRESCRIPTION: "wizard.uploadPrescriptions",
                INVOICE: "wizard.uploadInvoices",
                LAB: "wizard.uploadLabs",
              }[kind] as "wizard.uploadsPhotos" | "wizard.uploadPrescriptions" | "wizard.uploadInvoices" | "wizard.uploadLabs";
              const done = hasKind(kind);
              return (
                <div key={kind} className="rounded-2xl border border-border/70 p-3.5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                        {t(titleKey)}
                        {done ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="size-3" />
                            {t("common.verified")}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground">{t(descKey)}</p>
                      {kind === "PHOTO" ? (
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                          <ScanFace className="size-3.5" />
                          {t("wizard.privacyBlurDesc")}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <input
                    ref={inputRefs[kind]}
                    type="file"
                    accept="image/*,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      onPick(kind, e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => inputRefs[kind].current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      onPick(kind, e.dataTransfer.files);
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-3 py-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary-soft/40 hover:text-primary"
                  >
                    <Upload className="size-3.5" />
                    {t(btnKey)}
                  </button>
                  <p className="mt-1.5 text-center text-[10px] text-muted-foreground">{t("wizard.fileHint")}</p>

                  {pending.filter((f) => f.kind === kind).length > 0 ? (
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {pending
                        .filter((f) => f.kind === kind)
                        .map((f) => (
                          <li key={f.uid} className="flex items-center gap-2.5 rounded-2xl border border-border/70 bg-card p-2">
                            <span className="size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                              {f.previewUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={f.previewUrl} alt="" className="size-full object-cover" />
                              ) : (
                                <span className="grid size-full place-items-center text-muted-foreground">
                                  <FileImage className="size-5" />
                                </span>
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold">{f.file.name}</p>
                              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                {f.uploading ? (
                                  <>
                                    <Loader2 className="size-3 animate-spin" />
                                    {t("wizard.uploading")}
                                  </>
                                ) : f.failed ? (
                                  <span className="inline-flex items-center gap-1 text-destructive">
                                    <AlertCircle className="size-3" />
                                    {t("common.error")}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="size-3" />
                                    {(f.file.size / 1024).toFixed(0)} Ko
                                  </span>
                                )}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                {f.isCover ? (
                                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                    {t("wizard.cover")}
                                  </span>
                                ) : null}
                                {f.blurred ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                    <ScanFace className="size-2.5" />
                                    {t("wizard.blurApplied")}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {f.failed ? (
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="ghost"
                                  title={t("common.submit")}
                                  onClick={() => void uploadOne(f.uid, f.file)}
                                >
                                  <Upload className="size-4" />
                                </Button>
                              ) : null}
                              {kind === "PHOTO" && !f.isCover ? (
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="ghost"
                                  title={t("wizard.setCover")}
                                  onClick={() => setPendingCover(f.uid)}
                                >
                                  <Star className="size-4" />
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                title={t("wizard.deleteFile")}
                                className="text-muted-foreground hover:text-destructive"
                                onClick={() => removePending(f.uid)}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          </li>
                        ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {/* STEP 4 — REVIEW */}
        {step === 3 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-extrabold">{t("wizard.step4Title")}</h2>
              <p className="text-xs text-muted-foreground">{t("wizard.step4Desc")}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("wizard.step1")}</p>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.patientName")}</dt><dd className="font-bold">{patientName}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.age")}</dt><dd className="font-bold">{age} {t("common.years")}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.gender")}</dt><dd className="font-bold">{gender === "F" ? t("wizard.female") : t("wizard.male")}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.wilaya")}</dt><dd className="font-bold">{wilayaCode ? wilayaName(Number(wilayaCode), lang) : "—"}</dd></div>
                  {relation.trim() ? (
                    <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.relation")}</dt><dd className="font-bold">{relation}</dd></div>
                  ) : null}
                </dl>
              </div>

              <div className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("wizard.step2")}</p>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.specialty")}</dt><dd className="font-bold">{t(`specialty.${specialty}`)}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.hospital")}</dt><dd className="text-end font-bold">{hospital}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.urgency")}</dt><dd className="font-bold">{t(`urgency.${urgency}`)}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("wizard.targetAmount")}</dt><dd className="font-extrabold text-primary">{formatDZD(Number(targetAmount) || 0, lang)}</dd></div>
                </dl>
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("wizard.summary")}</p>
              <p className="whitespace-pre-line text-sm leading-relaxed">{summary}</p>
            </div>

            {costSum > 0 ? (
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("wizard.costTitle")}</p>
                <ul className="space-y-1 text-sm">
                  {costs.filter((c) => Number(c.amount) > 0).map((c, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span className="text-muted-foreground">{c.labelFr}</span>
                      <span className="font-bold tabular-nums">{formatDZD(Number(c.amount) || 0, lang)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("wizard.step3")}</p>
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                {(["PHOTO", "PRESCRIPTION", "INVOICE", "LAB"] as UploadKind[]).map((k) => {
                  const n = existingFiles.filter((m) => m.kind === k).length + pending.filter((f) => f.kind === k).length;
                  if (n === 0) return null;
                  return (
                    <span key={k} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1">
                      {t(KIND_BADGE_KEY[k] ?? "wizard.photoBadge")}
                      <span className="rounded-full bg-primary-soft px-1.5 text-[10px] font-bold text-primary">{n}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            <p className="flex items-start gap-2 rounded-2xl border border-primary/20 bg-primary-soft/50 p-3 text-xs leading-relaxed">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              {t("wizard.reviewNote")}
            </p>
          </div>
        ) : null}

        {error ? (
          <p className="mt-4 flex items-start gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-border/70 pt-4">
          <Button type="button" variant="outline" onClick={goPrev} disabled={step === 0 || busy}>
            <ArrowLeft className="size-4 rtl:rotate-180" />
            {t("common.previous")}
          </Button>
          {step < 3 ? (
            <Button type="button" onClick={goNext}>
              {t("common.next")}
              <ArrowRight className="size-4 rtl:rotate-180" />
            </Button>
          ) : (
            <Button type="button" onClick={() => void submit()} disabled={busy || pendingBusy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
              {t("wizard.submitCase")}
            </Button>
          )}
        </div>
      </section>

      <BlurTool
        file={blurCurrent}
        open={blurCurrent !== null}
        onOpenChange={(o) => {
          if (!o && blurCurrent && !blurHandledRef.current) {
            advanceBlur(null);
          }
        }}
        onDone={(res) => {
          blurHandledRef.current = true;
          advanceBlur(res);
        }}
      />
    </div>
  );
}
