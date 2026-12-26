"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "ek_install_dismissed";

export function InstallBanner() {
  const { t } = useI18n();
  const { available, installed, install } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  if (installed || dismissed || !available) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="no-print fixed inset-x-3 bottom-20 z-40 mx-auto max-w-xl animate-fade-up md:bottom-5">
      <div className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-card/95 p-3 shadow-lift backdrop-blur-lg">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
          <Smartphone className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{t("install.title")}</p>
          <p className="line-clamp-1 text-xs text-muted-foreground">{t("install.desc")}</p>
        </div>
        <Button
          size="sm"
          className="shrink-0"
          onClick={async () => {
            const outcome = await install();
            if (outcome === "accepted") toast.success(t("install.installed"));
          }}
        >
          <Download className="size-3.5" />
          {t("install.cta")}
        </Button>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("install.later")}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
