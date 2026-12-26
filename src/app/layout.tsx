import type { Metadata, Viewport } from "next";
import { Cairo, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import { getI18n } from "@/lib/i18n/server";
import { dirOf } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { getPendingCount } from "@/lib/cases";
import { ThemeProvider } from "@/components/theme-provider";
import { I18nProvider } from "@/components/i18n-provider";
import { CheckoutProvider } from "@/components/checkout/checkout-provider";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MobileNav } from "@/components/mobile-nav";
import { InstallBanner } from "@/components/install-banner";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

const APP_URL = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Runs before hydration so the Chrome install prompt is never missed.
const INSTALL_CAPTURE = `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__ekInstallPrompt=e;window.dispatchEvent(new Event('ek-install-available'));});window.addEventListener('appinstalled',function(){window.__ekInstallPrompt=null;window.dispatchEvent(new Event('ek-install-done'));});`;

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  applicationName: "El-Khair DZ",
  title: {
    default: "El-Khair DZ — منصة الخير | Dons médicaux vérifiés en Algérie",
    template: "%s | El-Khair DZ",
  },
  description:
    "Plateforme algérienne de dons médicaux vérifiés : chaque dossier est contrôlé par un médecin et l'administration avant publication. Payez en CIB, Edahabia, BaridiMob ou CCP.",
  keywords: ["El-Khair DZ", "منصة الخير", "don médical Algérie", "Zakat", "BaridiMob", "CIB", "Edahabia", "Chargily"],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "El-Khair DZ",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "El-Khair DZ",
    title: "El-Khair DZ — منصة الخير",
    description: "Soutenez un patient vérifié, en toute transparence.",
    locale: "fr_DZ",
    alternateLocale: ["ar_DZ"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#047857" },
    { media: "(prefers-color-scheme: dark)", color: "#022c22" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ lang }, user] = await Promise.all([getI18n(), getCurrentUser()]);
  const pending = user?.role === "ADMIN" ? await getPendingCount().catch(() => 0) : 0;

  return (
    <html lang={lang} dir={dirOf(lang)} suppressHydrationWarning className={`${jakarta.variable} ${cairo.variable}`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <Script id="ek-install-capture" strategy="beforeInteractive">
          {INSTALL_CAPTURE}
        </Script>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <I18nProvider lang={lang}>
            <CheckoutProvider>
              <div className="flex min-h-dvh flex-col">
                <SiteHeader
                  user={user ? { id: user.id, role: user.role, fullName: user.fullName, email: user.email } : null}
                  initialPending={pending}
                />
                <main className="flex-1 pb-24 md:pb-0">{children}</main>
                <SiteFooter />
              </div>
              <MobileNav user={user ? { role: user.role } : null} />
              <InstallBanner />
              <ServiceWorkerRegister />
              <Toaster />
            </CheckoutProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
