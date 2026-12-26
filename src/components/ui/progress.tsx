import * as React from "react";
import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  indicatorClassName,
  shimmer = false,
}: {
  value: number;
  className?: string;
  indicatorClassName?: string;
  shimmer?: boolean;
}) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("relative h-2.5 w-full overflow-hidden rounded-full bg-secondary", className)}
    >
      <div
        className={cn(
          "h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-[width] duration-700 ease-out",
          shimmer && pct > 0 && pct < 100 && "progress-shine",
          indicatorClassName,
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Avatar({
  name,
  className,
  tone = "emerald",
}: {
  name: string;
  className?: string;
  tone?: "emerald" | "gold" | "sky" | "slate";
}) {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("");
  const tones: Record<string, string> = {
    emerald: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    gold: "bg-amber-500/18 text-amber-800 dark:text-amber-300",
    sky: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    slate: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  };
  return (
    <span
      className={cn(
        "inline-grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold uppercase",
        tones[tone],
        className,
      )}
    >
      {letters || "؟"}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-muted", className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center", className)}>
      {icon ? <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">{icon}</div> : null}
      <h3 className="text-base font-bold">{title}</h3>
      {description ? <p className="max-w-md text-sm text-muted-foreground leading-relaxed">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
