"use client";

import { Download, Check, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Button } from "@/components/ui/button";

export function InstallButton({ className, size = "lg" }: { className?: string; size?: "default" | "lg" | "sm" }) {
  const { t } = useI18n();
  const { available, installed, install } = useInstallPrompt();

  if (installed) {
    return (
      <Button type="button" variant="outline" size={size} disabled className={className}>
        <Check className="size-4 text-primary" />
        {t("dl.installedBtn")}
      </Button>
    );
  }

  return (
    <div className={className}>
      <Button
        type="button"
        size={size}
        disabled={!available}
        onClick={async () => {
          const outcome = await install();
          if (outcome === "accepted") toast.success(t("install.installed"));
        }}
      >
        <Download className="size-4" />
        {t("dl.installBtn")}
      </Button>
      {!available ? (
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
          <Smartphone className="mt-0.5 size-3.5 shrink-0" />
          {t("dl.installUnavailable")}
        </p>
      ) : null}
    </div>
  );
}
