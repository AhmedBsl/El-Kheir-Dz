"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, Expand, FileText, ImageOff, Images, Minus, Plus, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { TranslationKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type GalleryItem = {
  id: string;
  kind: string;
  url: string;
  caption: string | null;
  blurred: boolean;
  redacted: boolean;
};

const KIND_KEY: Record<string, TranslationKey> = {
  PHOTO: "patient.photo",
  PRESCRIPTION: "patient.prescription",
  INVOICE: "patient.invoice",
  LAB: "patient.lab",
  EVALUATION: "patient.evaluationDoc",
  RECOVERY: "patient.recoveryPhoto",
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function PatientGallery({ items, patientName }: { items: GalleryItem[]; patientName: string }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);

  const safeIndex = items.length > 0 ? Math.min(index, items.length - 1) : 0;
  const current = items[safeIndex];

  const go = useCallback(
    (dir: 1 | -1) => {
      if (items.length < 2) return;
      setIndex((i) => (i + dir + items.length) % items.length);
    },
    [items.length],
  );

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPos({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!zoomOpen) return;
    resetZoom();
  }, [zoomOpen, safeIndex, resetZoom]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "+" || e.key === "=") setZoom((z) => clamp(z * 1.2, 1, 5));
      if (e.key === "-") setZoom((z) => clamp(z / 1.2, 1, 5));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomOpen, go]);

  // Native non-passive wheel listener so zooming does not scroll the page
  useEffect(() => {
    const el = stageRef.current;
    if (!zoomOpen || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => {
        const next = clamp(z * (e.deltaY < 0 ? 1.15 : 0.87), 1, 5);
        if (next <= 1) setPos({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomOpen]);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (zoom <= 1) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, tx: pos.x, ty: pos.y };
  }
  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    setPos({ x: dragRef.current.tx + (e.clientX - dragRef.current.x), y: dragRef.current.ty + (e.clientY - dragRef.current.y) });
  }
  function onPointerUp() {
    dragRef.current = null;
  }

  if (!current) {
    return (
      <div className="grid aspect-[16/11] w-full place-items-center rounded-3xl border border-border/70 bg-muted text-muted-foreground">
        <div className="flex flex-col items-center gap-2">
          <ImageOff className="size-8 opacity-50" />
          <span className="text-xs font-semibold">{t("patient.gallery")}</span>
        </div>
      </div>
    );
  }

  const isDoc = current.kind !== "PHOTO" && current.kind !== "RECOVERY";

  return (
    <div>
      <div className="group relative aspect-[16/11] w-full overflow-hidden rounded-3xl border border-border/70 bg-muted shadow-soft">
        {isDoc ? (
          <div className="grid size-full place-items-center bg-gradient-to-br from-slate-100 to-slate-200 p-4 dark:from-slate-800 dark:to-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.url} alt={current.caption ?? patientName} className="max-h-full max-w-full rounded-xl object-contain shadow-md" />
          </div>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={current.caption ?? patientName}
              className={cn("size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]", current.blurred && "blur-md")}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-slate-950/10" />
          </>
        )}

        <div className="absolute start-3 top-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
            {isDoc ? <FileText className="size-3.5" /> : <Images className="size-3.5" />}
            {t(KIND_KEY[current.kind] ?? "patient.photo")}
          </span>
          {current.redacted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
              {t("common.verified")}
            </span>
          ) : null}
        </div>

        <span className="absolute end-3 top-3 rounded-full bg-slate-950/65 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums backdrop-blur-sm">
          {safeIndex + 1} / {items.length}
        </span>

        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label={t("patient.seeFullImage")}
          className="absolute bottom-3 end-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm transition-transform hover:scale-105"
        >
          <Expand className="size-3.5" />
          {t("patient.seeFullImage")}
        </button>

        {items.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t("common.previous")}
              className="absolute start-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-800 shadow-md transition-opacity hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronLeft className="size-5 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t("common.next")}
              className="absolute end-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-800 shadow-md transition-opacity hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronRight className="size-5 rtl:rotate-180" />
            </button>
          </>
        ) : null}
      </div>

      {current.caption ? <p className="mt-2 text-xs text-muted-foreground">{current.caption}</p> : null}

      {items.length > 1 ? (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
          {items.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t(KIND_KEY[m.kind] ?? "patient.photo")}
              className={cn(
                "relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-muted transition-all",
                i === safeIndex ? "border-primary ring-2 ring-primary/25" : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              {m.kind === "PHOTO" || m.kind === "RECOVERY" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt="" className={cn("size-full object-cover", m.blurred && "blur-sm")} loading="lazy" />
              ) : (
                <span className="grid size-full place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400">
                  <FileText className="size-5" />
                </span>
              )}
            </button>
          ))}
        </div>
      ) : null}

      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent className="max-w-5xl border-0 bg-slate-950 p-0 text-white" showClose={false} aria-describedby={undefined}>
          <DialogTitle className="sr-only">{patientName}</DialogTitle>
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold">
                {t(KIND_KEY[current.kind] ?? "patient.photo")}
              </span>
              <span className="text-[11px] text-white/60 tabular-nums">
                {safeIndex + 1} / {items.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => clamp(z / 1.25, 1, 5))}
                className="grid size-8 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                aria-label="Zoom -"
              >
                <Minus className="size-4" />
              </button>
              <span className="w-12 text-center text-xs font-bold tabular-nums">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => clamp(z * 1.25, 1, 5))}
                className="grid size-8 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                aria-label="Zoom +"
              >
                <Plus className="size-4" />
              </button>
              <button
                type="button"
                onClick={resetZoom}
                className="grid size-8 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                aria-label={t("common.back")}
              >
                <RotateCcw className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="ms-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20"
              >
                {t("common.close")}
              </button>
            </div>
          </div>

          <div
            ref={stageRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onDoubleClick={() => (zoom > 1 ? resetZoom() : setZoom(2))}
            className={cn("relative grid h-[68vh] w-full place-items-center overflow-hidden bg-black/60 select-none", zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={current.caption ?? patientName}
              draggable={false}
              className="max-h-full max-w-full object-contain transition-transform duration-150 ease-out"
              style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${zoom})` }}
            />
            {items.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(-1);
                  }}
                  className="absolute start-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 hover:bg-black/75"
                  aria-label={t("common.previous")}
                >
                  <ChevronLeft className="size-5 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                  className="absolute end-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 hover:bg-black/75"
                  aria-label={t("common.next")}
                >
                  <ChevronRight className="size-5 rtl:rotate-180" />
                </button>
              </>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5 text-[11px] text-white/60">
            <span>{t("patient.imageZoomHint")}</span>
            {current.caption ? <span className="truncate text-white/80">{current.caption}</span> : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
