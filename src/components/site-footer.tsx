import Link from "next/link";
import { HeartHandshake, Mail, MapPin, ShieldCheck } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { LogoMark } from "@/components/logo";

export async function SiteFooter() {
  const { t, lang } = await getI18n();
  const year = new Date().getFullYear();
  return (
    <footer className="no-print mt-20 border-t border-border/60 bg-gradient-to-b from-card to-secondary/60">
      <div className="container-page grid gap-10 py-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="flex items-center gap-2.5">
            <LogoMark size={38} />
            <div>
              <p className="text-lg font-extrabold">{lang === "ar" ? "منصة الخير" : "El-Khair DZ"}</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {lang === "ar" ? "El-Khair DZ" : "منصة الخير"}
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">{t("footer.aboutText")}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="stamp-verified">
              <ShieldCheck className="size-3.5" />
              {t("card.verifiedStamp")}
            </span>
          </div>
        </div>

        <div className="md:col-span-3">
          <h4 className="text-sm font-bold">{t("footer.links")}</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            <li><Link href="/" className="transition-colors hover:text-primary">{t("nav.store")}</Link></li>
            <li><Link href="/?tab=stories" className="transition-colors hover:text-primary">{t("nav.stories")}</Link></li>
            <li><Link href="/how-it-works" className="transition-colors hover:text-primary">{t("footer.how")}</Link></li>
            <li><Link href="/download" className="transition-colors hover:text-primary">{t("footer.download")}</Link></li>
            <li><Link href="/#zakat" className="transition-colors hover:text-primary">{t("footer.zakat")}</Link></li>
            <li>
              <Link href="/register?type=PATIENT" className="inline-flex items-center gap-1.5 transition-colors hover:text-primary">
                <HeartHandshake className="size-3.5" /> {t("footer.patient")}
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h4 className="text-sm font-bold">{t("footer.legal")}</h4>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{lang === "ar" ? "الجزائر العاصمة، الجزائر" : "Alger, Algérie"}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="mt-0.5 size-4 shrink-0 text-primary" />
              <a href="mailto:contact@elkhair-dz.app" className="hover:text-primary">contact@elkhair-dz.app</a>
            </li>
            <li>
              <Link href="/how-it-works#faq" className="hover:text-primary">{t("how.faqTitle")}</Link>
            </li>
          </ul>
          <p className="mt-5 rounded-xl border border-border/70 bg-background/60 p-3 text-xs leading-relaxed text-muted-foreground">
            {t("footer.disclaimer")}
          </p>
        </div>
      </div>
      <div className="border-t border-border/60">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted-foreground sm:flex-row">
          <p>{t("footer.rights", { year })}</p>
          <p className="font-semibold">{t("receipt.thanksAr")}</p>
        </div>
      </div>
    </footer>
  );
}
