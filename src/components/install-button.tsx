"use client";

import { useState } from "react";
import { Download, Check, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Button } from "@/components/ui/button";
import { InstallHelpDialog } from "@/components/install-help-dialog";

export function InstallButton({
  className,
  size = "lg",
  variant = "default",
  label,
  hint = true,
}: {
  className?: string;
  size?: "default" | "lg" | "sm";
  variant?: "default" | "outline" | "gold";
  label?: string;
  hint?: boolean;
}) {
  const { t } = useI18n();
  const { available, installed, install } = useInstallPrompt();
  const [helpOpen, setHelpOpen] = useState(false);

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
        variant={variant}
        onClick={async () => {
          if (!available) {
            setHelpOpen(true);
            return;
          }
          const outcome = await install();
          if (outcome === "accepted") toast.success(t("install.installed"));
          else if (outcome === "unavailable") setHelpOpen(true);
        }}
      >
        <Download className="size-4" />
        {label ?? t("dl.installBtn")}
      </Button>
      {hint && !available ? (
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
          <Smartphone className="mt-0.5 size-3.5 shrink-0" />
          {t("dl.installUnavailable")}
        </p>
      ) : null}
      <InstallHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}
