"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Loader2, ScanFace, ShieldCheck, Undo2 } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type BlurResult = { file: File; blurred: boolean; previewUrl: string };

type Selection = { x: number; y: number; w: number; h: number };

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("IMAGE_LOAD_FAILED"));
    img.src = url;
  });
}

/**
 * Built-in Privacy Face-Blur Tool.
 * Pixelates the selected elliptical area (faces, names, IDs) directly on a canvas
 * and exports a new PNG file — the original sensitive image never leaves the browser unblurred.
 */
export function BlurTool({
  file,
  open,
  onOpenChange,
  onDone,
}: {
  file: File | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (result: BlurResult | null) => void;
}) {
  const { t } = useI18n();
  const originalRef = useRef<HTMLCanvasElement | null>(null);
  const workingRef = useRef<HTMLCanvasElement | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [strength, setStrength] = useState(18);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [applied, setApplied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [renderTick, setRenderTick] = useState(0);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const fileUrlRef = useRef<string | null>(null);

  // Load the image into two canvases: original (untouched) + working copy.
  useEffect(() => {
    if (!open || !file) return;
    let cancelled = false;
    const url = URL.createObjectURL(file);
    fileUrlRef.current = url;
    setReady(false);
    setSelection(null);
    setApplied(false);

    (async () => {
      try {
        const img = await loadImage(url);
        if (cancelled) return;
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const original = document.createElement("canvas");
        original.width = w;
        original.height = h;
        original.getContext("2d")?.drawImage(img, 0, 0, w, h);
        originalRef.current = original;

        const working = document.createElement("canvas");
        working.width = w;
        working.height = h;
        working.getContext("2d")?.drawImage(original, 0, 0);
        workingRef.current = working;

        setDims({ w, h });
        setReady(true);
        setRenderTick((n) => n + 1);
      } catch {
        if (!cancelled) onOpenChange(false);
      }
    })();

    return () => {
      cancelled = true;
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = null;
    };
  }, [file, open, onOpenChange]);

  // Draw the working canvas into the visible preview.
  useEffect(() => {
    if (!ready) return;
    const working = workingRef.current;
    const preview = document.getElementById("blur-preview-canvas") as HTMLCanvasElement | null;
    if (!working || !preview) return;
    preview.width = working.width;
    preview.height = working.height;
    const ctx = preview.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, preview.width, preview.height);
    ctx.drawImage(working, 0, 0);
  }, [ready, renderTick]);

  const toCanvasPoint = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * dims.w;
      const y = ((e.clientY - rect.top) / rect.height) * dims.h;
      return { x: Math.min(dims.w, Math.max(0, x)), y: Math.min(dims.h, Math.max(0, y)) };
    },
    [dims],
  );

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!ready) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toCanvasPoint(e);
    dragRef.current = p;
    setSelection({ x: p.x, y: p.y, w: 0, h: 0 });
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const p = toCanvasPoint(e);
    const s = dragRef.current;
    setSelection({
      x: Math.min(s.x, p.x),
      y: Math.min(s.y, p.y),
      w: Math.abs(p.x - s.x),
      h: Math.abs(p.y - s.y),
    });
  }

  function onPointerUp() {
    dragRef.current = null;
    if (selection && (selection.w < 12 || selection.h < 12)) setSelection(null);
  }

  function applyBlur() {
    const working = workingRef.current;
    if (!working || !selection) return;
    if (selection.w < 12 || selection.h < 12) return;
    const ctx = working.getContext("2d");
    if (!ctx) return;

    const x = Math.max(0, Math.floor(selection.x));
    const y = Math.max(0, Math.floor(selection.y));
    const w = Math.min(working.width - x, Math.ceil(selection.w));
    const h = Math.min(working.height - y, Math.ceil(selection.h));
    if (w <= 0 || h <= 0) return;

    // Pixelation (mosaic) of the bounding box — cross-browser, no ctx.filter dependency.
    const block = Math.max(4, Math.round(strength));
    const imgData = ctx.getImageData(x, y, w, h);
    const d = imgData.data;
    for (let by = 0; by < h; by += block) {
      for (let bx = 0; bx < w; bx += block) {
        const endY = Math.min(h, by + block);
        const endX = Math.min(w, bx + block);
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let n = 0;
        for (let yy = by; yy < endY; yy++) {
          for (let xx = bx; xx < endX; xx++) {
            const idx = (yy * w + xx) * 4;
            r += d[idx];
            g += d[idx + 1];
            b += d[idx + 2];
            a += d[idx + 3];
            n += 1;
          }
        }
        r = Math.round(r / n);
        g = Math.round(g / n);
        b = Math.round(b / n);
        a = Math.round(a / n);
        for (let yy = by; yy < endY; yy++) {
          for (let xx = bx; xx < endX; xx++) {
            const idx = (yy * w + xx) * 4;
            d[idx] = r;
            d[idx + 1] = g;
            d[idx + 2] = b;
            d[idx + 3] = a;
          }
        }
      }
    }

    const temp = document.createElement("canvas");
    temp.width = working.width;
    temp.height = working.height;
    const tctx = temp.getContext("2d");
    if (!tctx) return;
    tctx.putImageData(imgData, x, y);

    // Composite only inside the elliptical selection on the working canvas.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(temp, 0, 0);
    ctx.restore();

    setApplied(true);
    setSelection(null);
    setRenderTick((n) => n + 1);
  }

  function undo() {
    const original = originalRef.current;
    const working = workingRef.current;
    if (!original || !working) return;
    const ctx = working.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, working.width, working.height);
    ctx.drawImage(original, 0, 0);
    setApplied(false);
    setSelection(null);
    setRenderTick((n) => n + 1);
  }

  async function save() {
    const working = workingRef.current;
    if (!working || !file) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => working.toBlob(resolve, "image/png", 0.92));
      if (!blob) return;
      const base = file.name.replace(/\.[^.]+$/, "") || "photo";
      const outFile = new File([blob], `${base}-privacy.png`, { type: "image/png" });
      const previewUrl = URL.createObjectURL(blob);
      onDone({ file: outFile, blurred: applied, previewUrl });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  const displayRatio = dims.w > 0 && dims.h > 0 ? "max-h-[52vh]" : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
              <ScanFace className="size-5" />
            </span>
            {t("blur.title")}
          </DialogTitle>
          <DialogDescription>{t("blur.subtitle")}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <p className="flex items-start gap-1.5 rounded-xl border border-primary/20 bg-primary-soft/50 p-2.5 text-xs leading-relaxed">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            {t("blur.tip")}
          </p>

          <div className="relative mx-auto flex w-fit max-w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-slate-950">
            {ready ? (
              <div
                className={`relative ${displayRatio} touch-none select-none`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                style={{ cursor: "crosshair" }}
              >
                <canvas id="blur-preview-canvas" className="block h-auto max-h-[52vh] w-auto max-w-full" />
                {selection ? (
                  <svg className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${dims.w} ${dims.h}`} preserveAspectRatio="none">
                    <ellipse
                      cx={selection.x + selection.w / 2}
                      cy={selection.y + selection.h / 2}
                      rx={Math.max(1, selection.w / 2)}
                      ry={Math.max(1, selection.h / 2)}
                      fill="rgba(5,150,105,.18)"
                      stroke="#34d399"
                      strokeWidth={Math.max(2, dims.w / 300)}
                      strokeDasharray={`${Math.max(6, dims.w / 90)} ${Math.max(4, dims.w / 140)}`}
                    />
                  </svg>
                ) : null}
              </div>
            ) : (
              <div className="grid h-64 w-full place-items-center text-white/70">
                <Loader2 className="size-6 animate-spin" />
              </div>
            )}
          </div>

          <p className="text-center text-xs text-muted-foreground">{t("blur.dragHint")}</p>

          <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-muted/40 p-3 sm:flex-row sm:items-center">
            <label className="flex flex-1 items-center gap-2 text-xs font-bold">
              {t("blur.strength")}
              <input
                type="range"
                min={6}
                max={44}
                step={2}
                value={strength}
                onChange={(e) => setStrength(Number(e.target.value))}
                className="flex-1 accent-emerald-600"
              />
              <span className="w-10 text-end tabular-nums text-muted-foreground">{strength}px</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" onClick={applyBlur} disabled={!selection || busy}>
                <ScanFace className="size-3.5" />
                {t("blur.apply")}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={undo} disabled={!applied || busy}>
                <Undo2 className="size-3.5" />
                {t("blur.undo")}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelection(null)} disabled={!selection || busy}>
                <Eraser className="size-3.5" />
                {t("blur.reset")}
              </Button>
            </div>
          </div>
          {applied ? <p className="text-center text-xs font-bold text-primary">{t("blur.saved")}</p> : null}
        </DialogBody>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onDone(null);
              onOpenChange(false);
            }}
            disabled={busy}
          >
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={save} disabled={!ready || busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            {t("blur.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
