"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, Loader2, ScanFace, Star, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { BlurTool, type BlurResult } from "@/components/patient/blur-tool";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/field";

const KINDS = [
  { value: "PHOTO", key: "wizard.photoBadge" },
  { value: "PRESCRIPTION", key: "wizard.prescriptionBadge" },
  { value: "INVOICE", key: "wizard.invoiceBadge" },
  { value: "LAB", key: "wizard.labBadge" },
] as const;

type AddKind = (typeof KINDS)[number]["value"];

export function AddDocument({ caseId }: { caseId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<AddKind>("PRESCRIPTION");
  const [caption, setCaption] = useState("");
  const [isCover, setIsCover] = useState(false);
  const [picked, setPicked] = useState<{ file: File; previewUrl: string | null; blurred: boolean } | null>(null);
  const [blurTarget, setBlurTarget] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setKind("PRESCRIPTION");
    setCaption("");
    setIsCover(false);
    setPicked(null);
    setBlurTarget(null);
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (kind === "PHOTO") {
      setBlurTarget(file);
    } else {
      setPicked({ file, previewUrl: null, blurred: false });
    }
  }

  function onBlurDone(res: BlurResult | null) {
    if (!blurTarget) return;
    if (res) {
      setPicked({ file: res.file, previewUrl: res.previewUrl, blurred: res.blurred });
    } else {
      setPicked({ file: blurTarget, previewUrl: URL.createObjectURL(blurTarget), blurred: false });
    }
    setBlurTarget(null);
  }

  async function submit() {
    if (!picked) {
      toast.error(t("wizard.validationRequired"));
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", picked.file);
      fd.append("folder", "cases");
      const up = await fetch("/api/uploads", { method: "POST", body: fd });
      const upData = (await up.json().catch(() => null)) as { file?: { url: string; key: string } } | null;
      if (!up.ok || !upData?.file) {
        toast.error(t("common.error"));
        return;
      }
      const res = await fetch(`/api/cases/${caseId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          url: upData.file.url,
          storageKey: upData.file.key,
          caption: caption.trim() || null,
          isCover: isCover && kind === "PHOTO",
          blurred: picked.blurred,
        }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      toast.success(t("pd.docAdded"));
      setOpen(false);
      reset();
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <FilePlus2 className="size-3.5" />
        {t("pd.addDocsBtn")}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (busy) return;
          setOpen(o);
          if (!o) reset();
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("pd.addDocsTitle")}</DialogTitle>
            <DialogDescription>{t("pd.addDocsDesc")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div>
              <Label htmlFor="add-doc-kind" className="mb-1.5">{t("wizard.step3")}</Label>
              <Select
                id="add-doc-kind"
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as AddKind);
                  setPicked(null);
                  setIsCover(false);
                }}
                className="h-11"
              >
                {KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {t(k.key)}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <input
                ref={inputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {picked ? (
                <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/30 p-2.5">
                  <span className="size-14 shrink-0 overflow-hidden rounded-xl border border-border bg-card">
                    {picked.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={picked.previewUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <span className="grid size-full place-items-center text-muted-foreground">
                        <FilePlus2 className="size-5" />
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold">{picked.file.name}</p>
                    <p className="text-[11px] text-muted-foreground">{(picked.file.size / 1024).toFixed(0)} Ko</p>
                    {picked.blurred ? (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <ScanFace className="size-2.5" />
                        {t("wizard.blurApplied")}
                      </span>
                    ) : null}
                  </div>
                  <Button type="button" size="icon-sm" variant="ghost" onClick={() => setPicked(null)} disabled={busy}>
                    <X className="size-4" />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary-soft/40 hover:text-primary"
                >
                  <Upload className="size-4" />
                  {t("wizard.uploadBtn")}
                </button>
              )}
              <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                {kind === "PHOTO" ? t("wizard.privacyBlurDesc") : t("wizard.fileHint")}
              </p>
            </div>

            <div>
              <Label htmlFor="add-doc-caption" className="mb-1.5">
                {t("pd.docCaptionLabel")}
              </Label>
              <Input
                id="add-doc-caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={t("pd.docCaptionPh")}
                className="h-11"
                maxLength={200}
              />
            </div>

            {kind === "PHOTO" ? (
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={isCover} onChange={(e) => setIsCover(e.target.checked)} className="size-4 accent-emerald-600" />
                <Star className="size-3.5 text-amber-500" />
                {t("wizard.setCover")}
              </label>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button type="button" onClick={() => void submit()} disabled={busy || !picked}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              {busy ? t("wizard.uploading") : t("wizard.uploadBtn")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BlurTool
        file={blurTarget}
        open={blurTarget !== null}
        onOpenChange={(o) => {
          if (!o && blurTarget) onBlurDone(null);
        }}
        onDone={onBlurDone}
      />
    </>
  );
}
