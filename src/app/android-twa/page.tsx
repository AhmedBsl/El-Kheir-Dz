import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Chrome,
  Download,
  FileCode2,
  Layers,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  TerminalSquare,
} from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Guide Android TWA / Play Store",
  description: "Transformez El-Khair DZ en application Android native publiée sur Google Play grâce à Trusted Web Activity (Bubblewrap).",
};

const bubblewrapCommands = `# 1. Prérequis
npm i -g @bubblewrap/cli

# 2. Initialiser le projet depuis le manifeste en ligne
bubblewrap init --manifest=https://votre-domaine.tld/manifest.webmanifest

# 3. Générer le projet Android (dossier android-twa/)
bubblewrap build

# 4. Tester sur un appareil connecté
adb install -r app-release-signed.apk`;

const assetLinksSnippet = `[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "dz.elkhair.app",
      "sha256_cert_fingerprints": ["AA:BB:CC:...:ZZ"]
    }
  }
]`;

const steps = [
  {
    icon: Layers,
    title: "1. Prérequis",
    desc: "Node.js 20+, JDK 17 et le SDK Android (ANDROID_HOME). Le manifeste /manifest.webmanifest et le service worker /sw.js sont déjà servis par l'application.",
  },
  {
    icon: TerminalSquare,
    title: "2. Générer le projet",
    desc: "Le dossier /android-twa contient le twa-manifest.json prêt à l'emploi (package dz.elkhair.app, écran de démarrage aux couleurs d'El-Khair DZ).",
  },
  {
    icon: BadgeCheck,
    title: "3. Digital Asset Links",
    desc: "Pour masquer la barre du navigateur, déposez /.well-known/assetlinks.json avec l'empreinte SHA-256 de votre clé de signature.",
  },
  {
    icon: PlayCircle,
    title: "4. Publier sur Google Play",
    desc: "Téléversez l'App Bundle (.aab) dans la Play Console. L'application native reste 100 % synchronisée avec la PWA : mêmes dons, mêmes dossiers vérifiés.",
  },
];

export default async function AndroidTwaPage() {
  const { t } = await getI18n();

  return (
    <div className="pb-4">
      <section className="relative overflow-hidden border-b border-border/60 bg-hero-mesh">
        <div className="container-page py-10 sm:py-12">
          <Link href="/download" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-primary">
            <ArrowLeft className="size-3.5 rtl:rotate-180" />
            {t("common.back")}
          </Link>
          <div className="mt-4 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
              <Smartphone className="size-7" />
            </span>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary">
                <ShieldCheck className="size-3.5" />
                Trusted Web Activity · Play Store
              </span>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{t("dl.twaGuide")}</h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("dl.androidDesc")}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page mt-8 grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-7 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {steps.map((s) => (
              <div key={s.title} className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
                <span className="grid size-10 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <s.icon className="size-5" />
                </span>
                <h2 className="mt-3 text-sm font-extrabold">{s.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <TerminalSquare className="size-4 text-primary" />
              <h2 className="text-sm font-extrabold">Commandes Bubblewrap</h2>
            </div>
            <pre dir="ltr" className="mt-3 overflow-x-auto rounded-2xl bg-slate-950 p-4 font-mono text-[11.5px] leading-relaxed text-emerald-100">
              <code>{bubblewrapCommands}</code>
            </pre>
          </div>

          <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <FileCode2 className="size-4 text-primary" />
              <h2 className="text-sm font-extrabold">public/.well-known/assetlinks.json</h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Remplacez l&apos;empreinte par celle de votre keystore (<code className="font-mono">keytool -list -v -keystore android.keystore</code>) puis redéployez.
            </p>
            <pre dir="ltr" className="mt-3 overflow-x-auto rounded-2xl bg-slate-950 p-4 font-mono text-[11.5px] leading-relaxed text-sky-100">
              <code>{assetLinksSnippet}</code>
            </pre>
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl border border-primary/25 bg-gradient-to-br from-card to-primary-soft/40 p-5 shadow-soft">
            <h2 className="text-base font-extrabold">Pourquoi une TWA ?</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {[
                "Icône native sur l'écran d'accueil Android et fiche Play Store",
                "Plein écran sans barre d'adresse, navigation par onglets en bas",
                "Mises à jour instantanées : la TWA charge la PWA déployée",
                "Notifications push, paiement CIB/Edahabia et mode hors-ligne conservés",
                "Aucun code métier dupliqué : une seule base de code web",
              ].map((li) => (
                <li key={li} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                  {li}
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Button asChild variant="gold">
                <Link href="/download">
                  <Download className="size-4" />
                  {t("dl.pwaTitle")}
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/download">
                  <Chrome className="size-4" />
                  {t("dl.extTitle")}
                </Link>
              </Button>
            </div>
          </div>

          <div className="rounded-3xl border border-border/70 bg-secondary/40 p-5">
            <h2 className="text-sm font-extrabold">Fichiers fournis dans le dépôt</h2>
            <ul dir="ltr" className="mt-2.5 space-y-1.5 font-mono text-[11.5px] text-muted-foreground">
              <li>android-twa/twa-manifest.json</li>
              <li>android-twa/README.md</li>
              <li>public/manifest.webmanifest</li>
              <li>public/sw.js</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
