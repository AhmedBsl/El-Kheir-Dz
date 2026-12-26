"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartHandshake, Siren, Smartphone, Store, UserRound } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { useCheckout } from "@/components/checkout/checkout-provider";
import { cn } from "@/lib/utils";

export function MobileNav({ user }: { user: { role: "DONOR" | "PATIENT" | "ADMIN" } | null }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const checkout = useCheckout();
  const [search, setSearch] = useState("");

  useEffect(() => {
    setSearch(window.location.search);
  }, [pathname]);

  const onStore = pathname === "/";
  const urgentActive = onStore && search.includes("quick=urgent");
  const storeActive = onStore && !urgentActive;
  const accountHref = user
    ? user.role === "ADMIN"
      ? "/dashboard/admin"
      : user.role === "PATIENT"
        ? "/dashboard/patient"
        : "/dashboard/donor"
    : "/login";
  const accountActive = pathname.startsWith("/dashboard") || pathname.startsWith("/login") || pathname.startsWith("/register");
  const downloadActive = pathname.startsWith("/download");

  const item =
    "relative flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold transition-colors";

  return (
    <nav
      aria-label="Mobile navigation"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-border/70 glass pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-stretch gap-1 px-2 py-1.5">
        <Link href="/" className={cn(item, storeActive ? "text-primary" : "text-muted-foreground")}>
          <Store className={cn("size-5", storeActive && "scale-110")} />
          {t("nav.tabStore")}
          {storeActive ? <span className="absolute -bottom-0.5 h-0.5 w-6 rounded-full bg-primary" /> : null}
        </Link>
        <Link href="/?quick=urgent" className={cn(item, urgentActive ? "text-red-500" : "text-muted-foreground")}>
          <span className="relative">
            <Siren className={cn("size-5", urgentActive && "scale-110")} />
            {!urgentActive ? <span className="absolute -end-0.5 -top-0.5 size-1.5 animate-pulse rounded-full bg-red-500" /> : null}
          </span>
          {t("nav.tabUrgent")}
          {urgentActive ? <span className="absolute -bottom-0.5 h-0.5 w-6 rounded-full bg-red-500" /> : null}
        </Link>
        <button
          type="button"
          onClick={() => checkout.open({ mode: "POOL" })}
          className="relative -mt-5 flex flex-1 flex-col items-center justify-center"
          aria-label={t("nav.tabPool")}
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 text-amber-950 shadow-[0_8px_20px_-6px_oklch(0.72_0.13_80/0.7)] ring-4 ring-background">
            <HeartHandshake className="size-6" />
          </span>
          <span className="mt-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">{t("nav.tabPool")}</span>
        </button>
        <Link href={accountHref} className={cn(item, accountActive ? "text-primary" : "text-muted-foreground")}>
          <UserRound className={cn("size-5", accountActive && "scale-110")} />
          {t("nav.tabAccount")}
          {accountActive ? <span className="absolute -bottom-0.5 h-0.5 w-6 rounded-full bg-primary" /> : null}
        </Link>
        <Link href="/download" className={cn(item, downloadActive ? "text-primary" : "text-muted-foreground")}>
          <Smartphone className={cn("size-5", downloadActive && "scale-110")} />
          {t("nav.tabDownload")}
          {downloadActive ? <span className="absolute -bottom-0.5 h-0.5 w-6 rounded-full bg-primary" /> : null}
        </Link>
      </div>
    </nav>
  );
}
