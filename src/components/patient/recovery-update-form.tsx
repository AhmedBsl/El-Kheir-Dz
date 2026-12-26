"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";

export function RecoveryUpdateForm({ caseId }: { caseId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<{ file: File; previewUrl: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2 || body.trim().length < 2) {
      setError(t("pd.updateNeedsTitle"));
      return;
    }
    setBusy(true);
    try {
      let mediaUrl: string | null = null;
      let storageKey: string | null = null;
      if (photo) {
        const fd = new FormData();
        fd.append("file", photo.file);
        fd.append("folder", "recovery");
        const up = await fetch("/api/uploads", { method: "POST", body: fd });
        const upData = (await up.json().catch(() => null)) as { file?: { url: string; key: string } } | null;
        if (!up.ok || !upData?.file) {
          setError(t("common.error"));
          return;
        }
        mediaUrl = upData.file.url;
        storageKey = upData.file.key;
      }

      const res = await fetch(`/api/cases/${caseId}/updates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          mediaUrl,
          storageKey,
        }),
      });
      if (!res.ok) {
        setError(t("common.error"));
        return;
      }
      toast.success(t("pd.updatePosted"));
      setTitle("");
      setBody("");
      setPhoto(null);
      router.refresh();
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border/70 bg-muted/30 p-3.5">
      <div>
        <Label htmlFor="upd-title" className="mb-1.5">{t("pd.updateTitleLabel")}</Label>
        <Input
          id="upd-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("pd.updateTitlePh")}
          className="h-11"
          maxLength={160}
        />
      </div>
      <div>
        <Label htmlFor="upd-body" className="mb-1.5">{t("pd.updateBodyLabel")}</Label>
        <Textarea
          id="upd-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("pd.updateBodyPh")}
          rows={4}
          maxLength={3000}
        />
      </div>
      <div>
        <Label className="mb-1.5">{t("pd.updatePhotoLabel")}</Label>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setPhoto({ file, previewUrl: URL.createObjectURL(file) });
          }}
        />
        {photo ? (
          <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.previewUrl} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
            <p className="min-w-0 flex-1 truncate text-xs font-semibold">{photo.file.name}</p>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => setPhoto(null)} disabled={busy}>
              <X className="size-4" />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card px-3 py-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            <ImagePlus className="size-4" />
            {t("pd.updatePhotoLabel")}
          </button>
        )}
      </div>
      {error ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">{error}</p>
      ) : null}
      <Button type="submit" className="w-full sm:w-auto" disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {t("pd.updatePost")}
      </Button>
    </form>
  );
}
