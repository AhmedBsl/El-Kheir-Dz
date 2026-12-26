import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import QRCode from "qrcode";
import {
  BellRing,
  CheckCircle2,
  Chrome,
  CloudOff,
  Download,
  ExternalLink,
  FileCode2,
  Layers,
  Puzzle,
  QrCode,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { PLATFORM } from "@/lib/catalog";
import { Button } from "@/components/ui/button";
import { InstallButton } from "@/components/install-button";
import { PushToggle } from "@/components/push-toggle";

export const metadata: Metadata = {
  title: "Application & extension",
  description: "Installez l'application PWA El-Khair DZ, téléchargez l'extension Chrome et suivez le guide Android TWA.",
};

export const dynamic = "force-dynamic";

export default async function DownloadPage() {
  const { t } = await getI18n();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

  const publicDir = path.join(process.cwd(), "public");
  const apkExists = fs.existsSync(path.join(publicDir, "downloads", "el-khair-dz.apk"));
  const zipExists = fs.existsSync(path.join(publicDir, "downloads", "el-khair-dz-chrome-extension.zip"));

  const qrOpts = { width: 360, margin: 1, errorCorrectionLevel: "M" as const, color: { dark: "#065f46", light: "#ffffff" } };
  const [qrApp, qrExt] = await Promise.all([
    QRCode.toDataURL(appUrl, qrOpts),
    QRCode.toDataURL(`${appUrl}${PLATFORM.extensionZipUrl}`, qrOpts),
  ]);

  const extSteps = [t("dl.extInstall1"), t("dl.extInstall2"), t("dl.extInstall3"), t("dl.extInstall4")];
  const extFeatures = [t("dl.extFeature1"), t("dl.extFeature2"), t("dl.extFeature3")];
  const iosSteps = [t("dl.iosStep1"), t("dl.iosStep2"), t("dl.iosStep3")];

  return (
    <div className="pb-4">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60 bg-hero-mesh">
        <div className="container-page py-12 text-center sm:py-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary">
            <Smartphone className="size-4" />
            PWA · Android · iOS · Chrome
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{t("dl.title")}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{t("dl.subtitle")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {[
              { icon: WifiOff, label: t("dl.offlineTitle") },
              { icon: BellRing, label: t("dl.pushTitle") },
              { icon: Smartphone, label: "Navigation mobile" },
              { icon: Chrome, label: t("dl.extTitle") },
            ].map((c) => (
              <span key={c.label} className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs font-bold text-muted-foreground">
                <c.icon className="size-3.5 text-primary" />
                {c.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="container-page mt-10 grid gap-5 lg:grid-cols-12">
        {/* PWA card */}
        <section className="rounded-3xl border border-primary/25 bg-card p-5 shadow-soft sm:p-6 lg:col-span-7">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
              <Smartphone className="size-6" />
            </span>
            <div>
              <h2 className="text-xl font-extrabold">{t("dl.pwaTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("dl.pwaDesc")}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-muted/40 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">{t("dl.offlineTitle")}</p>
              <p className="mt-1.5 flex items-start gap-2 text-sm leading-relaxed">
                <CloudOff className="mt-0.5 size-4 shrink-0 text-primary" />
                {t("dl.offlineDesc")}
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/40 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">{t("dl.pushTitle")}</p>
              <p className="mt-1.5 flex items-start gap-2 text-sm leading-relaxed">
                <BellRing className="mt-0.5 size-4 shrink-0 text-primary" />
                {t("dl.pushDesc")}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <InstallButton />
            </div>
            <PushToggle />
          </div>
        </section>

        {/* QR codes */}
        <section className="rounded-3xl border border-gold/35 bg-gradient-to-br from-card to-gold-soft/50 p-5 shadow-soft sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-2xl bg-gold-soft text-amber-700 dark:text-amber-300">
              <QrCode className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold leading-tight">{t("dl.qrTitle")}</h2>
              <p className="text-xs text-muted-foreground">{t("dl.qrDesc")}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-white p-3 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrApp} alt="QR El-Khair DZ" className="aspect-square w-full max-w-40 rounded-xl" />
              <p className="text-[11px] font-extrabold text-slate-800">El-Khair DZ</p>
              <p dir="ltr" className="max-w-full truncate font-mono text-[9px] text-slate-500">{appUrl.replace(/^https?:\/\//, "")}</p>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-white p-3 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrExt} alt="QR Chrome Extension" className="aspect-square w-full max-w-40 rounded-xl" />
              <p className="text-[11px] font-extrabold text-slate-800">{t("dl.qrExtTitle")}</p>
              <p className="font-mono text-[9px] text-slate-500">chrome-extension.zip</p>
            </div>
          </div>
          <Button asChild className="mt-4 w-full" variant="outline">
            <a href={appUrl}>
              <ExternalLink className="size-4" />
              {t("dl.qrOpen")}
            </a>
          </Button>
        </section>

        {/* Android */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <Smartphone className="size-5" />
            </span>
            <h2 className="text-lg font-extrabold leading-tight">{t("dl.androidTitle")}</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("dl.androidDesc")}</p>
          <div className="mt-4 flex flex-col gap-2">
            {apkExists ? (
              <Button asChild variant="gold">
                <a href={PLATFORM.apkUrl} download>
                  <Download className="size-4" />
                  {t("dl.apkBtn")}
                </a>
              </Button>
            ) : (
              <>
                <Button type="button" variant="gold" disabled>
                  <Download className="size-4" />
                  {t("dl.apkBtn")}
                </Button>
                <p className="rounded-xl border border-border/70 bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">{t("dl.apkNote")}</p>
              </>
            )}
            <Button asChild variant="outline">
              <Link href="/android-twa">
                <Layers className="size-4" />
                {t("dl.twaGuide")}
              </Link>
            </Button>
          </div>
        </section>

        {/* iOS */}
        <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6 lg:col-span-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-2xl bg-slate-500/12 text-slate-700 dark:text-slate-300">
              <Smartphone className="size-5" />
            </span>
            <h2 className="text-lg font-extrabold leading-tight">{t("dl.iosTitle")}</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("dl.iosDesc")}</p>
          <ol className="mt-4 space-y-2.5">
            {iosSteps.map((s, i) => (
              <li key={s} className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/40 p-3 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-extrabold text-primary-foreground">{i + 1}</span>
                <span className="leading-snug">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" />
            {t("install.iosHint")}
          </p>
        </section>

        {/* Chrome Extension */}
        <section className="relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-card via-card to-primary-soft/40 p-5 shadow-soft sm:p-6 lg:col-span-7">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
                <Puzzle className="size-6" />
              </span>
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary">
                  Manifest V3
                </span>
                <h2 className="mt-1 text-xl font-extrabold">{t("dl.extTitle")}</h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">{t("dl.extDesc")}</p>
              </div>
            </div>
            <Button asChild variant="gold" className="shrink-0">
              <a href={PLATFORM.extensionZipUrl} download>
                <Download className="size-4" />
                {t("dl.extDownload")}
              </a>
            </Button>
          </div>

          <ul className="mt-4 grid gap-2 sm:grid-cols-3">
            {extFeatures.map((f) => (
              <li key={f} className="flex items-start gap-2 rounded-xl border border-border/70 bg-card p-2.5 text-xs leading-snug">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                {f}
              </li>
            ))}
          </ul>

          <div className="mt-5">
            <p className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">{t("dl.extInstallTitle")}</p>
            <ol className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {extSteps.map((s, i) => (
                <li key={s} className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-card p-3 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-extrabold text-primary-foreground">{i + 1}</span>
                  <span className="leading-snug">{s}</span>
                </li>
              ))}
            </ol>
            {!zipExists ? (
              <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                Archive non générée : exécutez <code className="font-mono font-bold">npm run assets</code> ou utilisez le dossier{" "}
                <code className="font-mono font-bold">chrome-extension/</code>.
              </p>
            ) : null}
          </div>
        </section>

        {/* Technical */}
        <section className="rounded-3xl border border-border/70 bg-secondary/40 p-5 sm:p-6 lg:col-span-12">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-card text-primary shadow-sm">
                <FileCode2 className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold">{t("dl.manifestTitle")}</h2>
                <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">{t("dl.manifestDesc")}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <a href="/manifest.webmanifest" target="_blank" rel="noreferrer">
                  <FileCode2 className="size-3.5" /> manifest.webmanifest
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href="/sw.js" target="_blank" rel="noreferrer">
                  <FileCode2 className="size-3.5" /> sw.js
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/android-twa">
                  <Layers className="size-3.5" /> /android-twa
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
