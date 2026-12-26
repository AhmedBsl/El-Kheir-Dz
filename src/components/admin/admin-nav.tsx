"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, LayoutDashboard, Layers, ReceiptText, ShieldAlert } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

export function AdminNav({ initialPending = 0, initialProofs = 0 }: { initialPending?: number; initialProofs?: number }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [pending, setPending] = useState(initialPending);
  const [proofs, setProofs] = useState(initialProofs);

  useEffect(() => {
    setPending(initialPending);
    setProofs(initialProofs);
  }, [initialPending, initialProofs]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/admin/stats", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { pendingCount?: number; proofsToCheck?: number };
        if (!alive) return;
        setPending(data.pendingCount ?? 0);
        setProofs(data.proofsToCheck ?? 0);
      } catch {
        /* silent */
      }
    };
    void load();
    const id = window.setInterval(load, 15000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [pathname]);

  const items: { href: string; label: string; icon: typeof LayoutDashboard; badge: number; tone: string; exact?: boolean }[] = [
    { href: "/dashboard/admin", label: t("ad.navOverview"), icon: LayoutDashboard, badge: 0, tone: "", exact: true },
    { href: "/dashboard/admin/pending", label: t("ad.navPending"), icon: ShieldAlert, badge: pending, tone: "bg-amber-500 text-white" },
    { href: "/dashboard/admin/cases", label: t("ad.navCases"), icon: FolderKanban, badge: 0, tone: "" },
    { href: "/dashboard/admin/fund", label: t("ad.navFund"), icon: Layers, badge: 0, tone: "" },
    { href: "/dashboard/admin/payments", label: t("ad.navPayments"), icon: ReceiptText, badge: proofs, tone: "bg-rose-500 text-white" },
  ];

  return (
    <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card p-1.5 shadow-soft">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.href === "/dashboard/admin/pending" && item.badge > 0 ? t("ad.pendingBadge", { count: item.badge }) : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors",
              active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            <span className="whitespace-nowrap">{item.label}</span>
            {item.badge > 0 ? (
              <span className={cn("inline-grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none", item.tone)}>
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
