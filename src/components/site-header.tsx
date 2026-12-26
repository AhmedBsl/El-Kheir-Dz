"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Download,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Logo } from "@/components/logo";
import { LangSwitcher } from "@/components/lang-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCheckout } from "@/components/checkout/checkout-provider";
import { cn } from "@/lib/utils";

export type HeaderUser = {
  id: string;
  role: "DONOR" | "PATIENT" | "ADMIN";
  fullName: string;
  email: string | null;
};

export function SiteHeader({ user, initialPending = 0 }: { user: HeaderUser | null; initialPending?: number }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const checkout = useCheckout();
  const [pending, setPending] = useState(initialPending);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!user || user.role !== "ADMIN") return;
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/admin/stats", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { pendingCount: number };
        if (alive) setPending(data.pendingCount ?? 0);
      } catch {
        /* ignore */
      }
    };
    load();
    const id = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [user]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success(t("common.logout"));
    router.push("/");
    router.refresh();
  }

  const roleLabel = user ? t(`dash.role.${user.role}` as "dash.role.DONOR") : "";
  const dashHref = user ? (user.role === "ADMIN" ? "/dashboard/admin" : user.role === "PATIENT" ? "/dashboard/patient" : "/dashboard/donor") : "/login";

  const navLink = "rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

  return (
    <>
      <div className="no-print hidden border-b border-primary/15 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white md:block">
        <div className="container-page flex h-9 items-center justify-between text-[12px] font-medium">
          <p className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 text-amber-300" />
            {t("home.heroBadge")}
          </p>
          <div className="flex items-center gap-4">
            <Link href="/#zakat" className="hover:underline">{t("home.zakatTitle")}</Link>
            <span className="opacity-40">•</span>
            <Link href="/how-it-works" className="hover:underline">{t("nav.howItWorks")}</Link>
          </div>
        </div>
      </div>

      <header className="no-print sticky top-0 z-40 border-b border-border/60 glass">
        <div className="container-page flex h-16 items-center gap-3">
          <Logo href="/" ar={lang === "ar"} className="me-1" />

          <nav className="ms-4 hidden items-center gap-1 lg:flex">
            <Link href="/" className={navLink}>{t("nav.store")}</Link>
            <Link href="/?tab=stories" className={navLink}>{t("nav.stories")}</Link>
            <Link href="/how-it-works" className={navLink}>{t("nav.howItWorks")}</Link>
            <Link href="/download" className={navLink}>{t("nav.download")}</Link>
          </nav>

          <div className="ms-auto flex items-center gap-2">
            {user?.role === "ADMIN" ? (
              <Link
                href="/dashboard/admin/pending"
                className="relative hidden items-center gap-1.5 rounded-xl border border-gold/40 bg-gold-soft px-2.5 py-2 text-xs font-bold text-amber-800 transition-colors hover:brightness-95 sm:inline-flex dark:text-amber-300"
              >
                <ShieldCheck className="size-4" />
                {t("nav.admin")}
                {pending > 0 ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[10px] font-extrabold text-white">
                    {pending}
                  </span>
                ) : null}
              </Link>
            ) : null}

            <Button
              variant="gold"
              size="sm"
              className="hidden h-9 px-3.5 sm:inline-flex"
              onClick={() => checkout.open({ mode: "POOL" })}
            >
              <HeartHandshake className="size-4" />
              {t("nav.pool")}
            </Button>

            <LangSwitcher className="hidden sm:inline-flex" />
            <ThemeToggle className="hidden sm:grid" />

            {user ? (
              <>
                <NotificationBell />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-border/70 bg-card/70 px-2 text-sm font-semibold transition-colors hover:bg-accent"
                    >
                      <span className="grid size-6 place-items-center rounded-full bg-primary/15 text-primary">
                        <UserRound className="size-3.5" />
                      </span>
                      <span className="hidden max-w-28 truncate md:inline">{user.fullName.split(" ")[0]}</span>
                      <ChevronDown className="size-3.5 text-muted-foreground" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-60">
                    <DropdownMenuLabel>
                      <span className="block truncate text-[13px] font-bold text-foreground">{user.fullName}</span>
                      <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">{roleLabel}</span>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href={dashHref}>
                        <LayoutDashboard />
                        {t("nav.dashboard")}
                      </Link>
                    </DropdownMenuItem>
                    {user.role === "ADMIN" ? (
                      <DropdownMenuItem asChild>
                        <Link href="/dashboard/admin/pending">
                          <ShieldCheck />
                          {t("ad.navPending")}
                          {pending > 0 ? <Badge variant="warning" className="ms-auto">{pending}</Badge> : null}
                        </Link>
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={logout} className="text-destructive focus:text-destructive">
                      <LogOut />
                      {t("common.logout")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Button asChild variant="ghost" size="sm" className="h-9">
                  <Link href="/login">{t("common.login")}</Link>
                </Button>
                <Button asChild size="sm" className="h-9">
                  <Link href="/register">{t("common.register")}</Link>
                </Button>
              </div>
            )}

            <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  aria-label="Menu"
                  className="grid size-9 place-items-center rounded-xl border border-border/70 bg-card/70 text-foreground lg:hidden"
                >
                  <Menu className="size-4.5" />
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle>{t("app.name")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-1 px-5 pb-6 sm:px-6">
                  <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-accent">
                    <Store className="size-4 text-primary" /> {t("nav.store")}
                  </Link>
                  <Link href="/?tab=stories" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-accent">
                    <HeartHandshake className="size-4 text-primary" /> {t("nav.stories")}
                  </Link>
                  <Link href="/how-it-works" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-accent">
                    <ShieldCheck className="size-4 text-primary" /> {t("nav.howItWorks")}
                  </Link>
                  <Link href="/download" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-accent">
                    <Download className="size-4 text-primary" /> {t("nav.download")}
                  </Link>

                  <div className="my-2 flex items-center justify-between gap-2 border-y border-border/70 py-3">
                    <LangSwitcher />
                    <ThemeToggle />
                  </div>

                  {user ? (
                    <>
                      <div className="rounded-xl bg-muted/60 px-3 py-2.5">
                        <p className="text-sm font-bold">{user.fullName}</p>
                        <p className="text-xs text-muted-foreground">{roleLabel}</p>
                      </div>
                      <Button asChild className="mt-2">
                        <Link href={dashHref} onClick={() => setMobileOpen(false)}>
                          <LayoutDashboard className="size-4" /> {t("nav.dashboard")}
                        </Link>
                      </Button>
                      <Button variant="outline" onClick={() => { setMobileOpen(false); logout(); }}>
                        <LogOut className="size-4" /> {t("common.logout")}
                      </Button>
                    </>
                  ) : (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Button asChild variant="outline">
                        <Link href="/login" onClick={() => setMobileOpen(false)}>{t("common.login")}</Link>
                      </Button>
                      <Button asChild>
                        <Link href="/register" onClick={() => setMobileOpen(false)}>{t("common.register")}</Link>
                      </Button>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>
    </>
  );
}
