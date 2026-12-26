"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eraser, Loader2, Redo2, ShieldCheck, SquareDashed, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Rect = { x: number; y: number; w: number; h: number };

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("IMAGE_LOAD_FAILED"));
    img.src = url;
  });
}

/**
 * Admin redaction tool: draws opaque rectangles over sensitive data
 * (identities, addresses, file numbers) and replaces the media with a redacted PNG copy.
 */
export function RedactTool({
  caseId,
  media,
  open,
  onOpenChange,
}: {
  caseId: string;
  media: { id: string; url: string; kind: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const sourceRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);

  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [rects, setRects] = useState<Rect[]>([]);
  const [draft, setDraft] = useState<Rect | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !media) return;
    let cancelled = false;
    setReady(false);
    setRects([]);
    setDraft(null);

    (async () => {
      try {
        const img = await loadImage(media.url);
        if (cancelled) return;
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const source = sourceRef.current;
        if (!source) return;
        source.width = w;
        source.height = h;
        const ctx = source.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const overlay = overlayRef.current;
        if (overlay) {
          overlay.width = w;
          overlay.height = h;
        }
        setDims({ w, h });
        setReady(true);
      } catch {
        if (!cancelled) {
          toast.error(t("common.error"));
          onOpenChange(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [media, open, onOpenChange, t]);

  // Redraw overlay rectangles.
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || !ready) return;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    const all = draft ? [...rects, draft] : rects;
    const line = Math.max(2, dims.w / 400);
    for (const r of all) {
      ctx.fillStyle = "#000000";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = line;
      ctx.setLineDash([line * 3, line * 2]);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.setLineDash([]);
    }
  }, [rects, draft, ready, dims.w]);

  const toCanvasPoint = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * dims.w;
      const y = ((e.clientY - rect.top) / rect.height) * dims.h;
      return { x: Math.min(dims.w, Math.max(0, x)), y: Math.min(dims.h, Math.max(0, y)) };
    },
    [dims],
  );

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!ready || busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toCanvasPoint(e);
    dragRef.current = p;
    setDraft({ x: p.x, y: p.y, w: 0, h: 0 });
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dragRef.current) return;
    const p = toCanvasPoint(e);
    const s = dragRef.current;
    setDraft({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  }

  function onPointerUp() {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (draft && draft.w >= 6 && draft.h >= 6) {
      setRects((prev) => [...prev, draft]);
    }
    setDraft(null);
  }

  async function save() {
    const source = sourceRef.current;
    if (!source || !media || rects.length === 0) return;
    setBusy(true);
    try {
      const out = document.createElement("canvas");
      out.width = source.width;
      out.height = source.height;
      const ctx = out.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(source, 0, 0);
      ctx.fillStyle = "#000000";
      for (const r of rects) ctx.fillRect(r.x, r.y, r.w, r.h);

      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png", 0.94));
      if (!blob) {
        toast.error(t("common.error"));
        return;
      }
      const file = new File([blob], `redacted-${media.id.slice(0, 8)}.png`, { type: "image/png" });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "cases");
      const up = await fetch("/api/uploads", { method: "POST", body: fd });
      const upData = (await up.json().catch(() => null)) as { file?: { url: string; key: string } } | null;
      if (!up.ok || !upData?.file) {
        toast.error(t("common.error"));
        return;
      }
      const res = await fetch(`/api/cases/${caseId}/media`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId: media.id,
          url: upData.file.url,
          storageKey: upData.file.key,
          redacted: true,
        }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      toast.success(t("ad.redactSaved"));
      onOpenChange(false);
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
              <SquareDashed className="size-5" />
            </span>
            {t("ad.redactTitle")}
          </DialogTitle>
          <DialogDescription>{t("ad.redactSubtitle")}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <p className="rounded-xl border border-primary/20 bg-primary-soft/50 p-2.5 text-xs leading-relaxed">{t("ad.redactDrawHint")}</p>

          <div className="relative mx-auto flex w-fit max-w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-slate-950">
            {ready ? (
              <div className="relative max-h-[52vh] touch-none select-none">
                <canvas ref={sourceRef} className="block h-auto max-h-[52vh] w-auto max-w-full" />
                <canvas
                  ref={overlayRef}
                  className="absolute inset-0 size-full cursor-crosshair touch-none"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
              </div>
            ) : (
              <div className="grid h-64 w-full place-items-center text-white/70">
                <Loader2 className="size-6 animate-spin" />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setRects((prev) => prev.slice(0, -1))} disabled={rects.length === 0 || busy}>
              <Undo2 className="size-3.5" />
              {t("blur.undo")}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setRects([])} disabled={rects.length === 0 || busy}>
              <Eraser className="size-3.5" />
              {t("blur.reset")}
            </Button>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
              <Redo2 className="size-3" />
              {rects.length}
            </span>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={() => void save()} disabled={!ready || busy || rects.length === 0}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            {t("ad.redactSave")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
