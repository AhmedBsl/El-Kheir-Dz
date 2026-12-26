"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, HeartHandshake, Info } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type NotificationItem = {
  id: string;
  type: string;
  titleFr: string;
  titleAr: string;
  bodyFr: string;
  bodyAr: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export function NotificationBell() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items: NotificationItem[]; unread: number };
      if (!mounted.current) return;
      setItems(data.items ?? []);
      setUnread(data.unread ?? 0);
    } catch {
      /* offline — keep last state */
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    const id = setInterval(load, 25000);
    return () => {
      mounted.current = false;
      clearInterval(id);
    };
  }, [load]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  async function markRead(id?: string) {
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      setItems((prev) => prev.map((n) => (!id || n.id === id ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n)));
      setUnread((u) => (id ? Math.max(0, u - (items.find((n) => n.id === id && !n.readAt) ? 1 : 0)) : 0));
    } catch {
      /* ignore */
    }
  }

  async function openItem(n: NotificationItem) {
    if (!n.readAt) await markRead(n.id);
    setOpen(false);
    if (n.link) router.push(n.link);
    else router.refresh();
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("nav.notifications")}
          className="relative grid size-9 place-items-center rounded-xl border border-border/70 bg-card/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Bell className="size-4" />
          {unread > 0 ? (
            <span className="absolute -end-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[21rem] p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <p className="text-sm font-bold">{t("nav.notifications")}</p>
          {unread > 0 ? (
            <button
              type="button"
              onClick={() => markRead()}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary-soft"
            >
              <CheckCheck className="size-3.5" />
              {t("nav.markAllRead")}
            </button>
          ) : null}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-muted-foreground">
              <Bell className="size-6 opacity-50" />
              <p className="text-xs">{t("nav.noNotifications")}</p>
            </div>
          ) : (
            items.map((n) => {
              const Icon = n.type.includes("pool") ? HeartHandshake : Info;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => openItem(n)}
                  className={cn(
                    "flex w-full items-start gap-3 border-b border-border/60 px-3 py-2.5 text-start transition-colors last:border-b-0 hover:bg-accent/60",
                    !n.readAt && "bg-primary-soft/40",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
                      n.readAt ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary",
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-bold">{lang === "ar" ? n.titleAr : n.titleFr}</span>
                      {!n.readAt ? <span className="size-1.5 shrink-0 rounded-full bg-primary" /> : null}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
                      {lang === "ar" ? n.bodyAr : n.bodyFr}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
