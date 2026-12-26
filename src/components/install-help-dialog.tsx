"use client";

import { useEffect, useState } from "react";
import { Chrome, Compass, Info, MonitorSmartphone, Smartphone } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import type { TranslationKey } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Family = "ios" | "android" | "desktop";

function detectFamily(): { family: Family; embedded: boolean } {
  const ua = navigator.userAgent || "";
  const embedded = /Electron|Qoder|FBAN|FBAV|Instagram|Line\/|Twitter|; wv\)/i.test(ua);
  const ios = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) return { family: "ios", embedded };
  if (/Android/i.test(ua)) return { family: "android", embedded };
  return { family: "desktop", embedded };
}

const GUIDE: Record<Family, { icon: typeof Chrome; title: TranslationKey; steps: TranslationKey[] }> = {
  desktop: { icon: Chrome, title: "install.chromeTitle", steps: ["install.chromeStep1", "install.chromeStep2", "install.chromeStep3"] },
  android: { icon: Smartphone, title: "install.androidTitle", steps: ["install.androidStep1", "install.androidStep2", "install.androidStep3"] },
  ios: { icon: Compass, title: "install.iosTitle", steps: ["dl.iosStep1", "dl.iosStep2", "dl.iosStep3"] },
};

export function InstallHelpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n();
  const [detected, setDetected] = useState<{ family: Family; embedded: boolean }>({ family: "desktop", embedded: false });

  useEffect(() => {
    if (open) setDetected(detectFamily());
  }, [open]);

  const guide = GUIDE[detected.family];
  const Icon = guide.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <MonitorSmartphone className="size-5" />
            </span>
            {t("install.howTitle")}
          </DialogTitle>
          <DialogDescription>{t("install.howIntro")}</DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-3 pb-2">
          {detected.embedded ? (
            <p className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs font-semibold leading-relaxed text-amber-800 dark:text-amber-300">
              <Info className="mt-0.5 size-4 shrink-0" />
              {t("install.browserEmbedded")}
            </p>
          ) : null}

          <div className="rounded-2xl border border-border/70 bg-muted/30 p-3.5">
            <p className="flex items-center gap-2 text-sm font-extrabold">
              <Icon className="size-4 text-primary" />
              {t(guide.title)}
            </p>
            <ol className="mt-2.5 space-y-2">
              {guide.steps.map((key, i) => (
                <li key={key} className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-card p-2.5 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-extrabold text-primary-foreground">
                    {i + 1}
                  </span>
                  <span className="leading-snug">{t(key)}</span>
                </li>
              ))}
            </ol>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            {t("install.gotIt")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
