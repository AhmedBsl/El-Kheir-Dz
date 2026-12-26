import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn("rounded-2xl border border-border/70 bg-card text-card-foreground shadow-soft", className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex flex-col gap-1.5 p-5 pb-0 sm:p-6 sm:pb-0", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-title" className={cn("text-base font-bold leading-tight tracking-tight", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("p-5 sm:p-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center p-5 pt-0 sm:p-6 sm:pt-0", className)} {...props} />;
}

export function StatCard({
  icon,
  label,
  value,
  hint,
  tone = "emerald",
  className,
}: {
  icon?: React.ReactNode;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "emerald" | "gold" | "sky" | "rose" | "slate" | "violet";
  className?: string;
}) {
  const tones: Record<string, string> = {
    emerald: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    gold: "bg-amber-500/14 text-amber-600 dark:text-amber-400",
    sky: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    rose: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    slate: "bg-slate-500/12 text-slate-600 dark:text-slate-300",
    violet: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
  };
  return (
    <Card className={cn("relative overflow-hidden", className)}>
      <div className="flex items-start gap-4 p-5">
        {icon ? <div className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tones[tone])}>{icon}</div> : null}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 truncate text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
      </div>
    </Card>
  );
}
