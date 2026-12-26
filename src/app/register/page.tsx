import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BadgeCheck, FileHeart, GraduationCap, Sparkles } from "lucide-react";
import { getCurrentUser, dashboardPathFor } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { safeRedirectPath } from "@/lib/utils";
import { LogoMark } from "@/components/logo";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Créer un compte — El-Khair DZ",
};

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; type?: string; identifier?: string; donate?: string; oauth?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const target = safeRedirectPath(sp.next, "");
  if (user) redirect(target || dashboardPathFor(user.role));

  const { t } = await getI18n();
  const initialType = sp.type === "PATIENT" ? "PATIENT" : "DONOR";

  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-hero-mesh" />
      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-border/70 bg-card p-6 shadow-lift sm:p-8 lg:col-span-7">
            <div className="flex items-center gap-2.5">
              <LogoMark size={40} />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">El-Khair DZ</p>
                <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">{t("auth.registerTitle")}</h1>
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("auth.registerSubtitle")}</p>
            {sp.donate === "1" ? (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold-soft px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                <Sparkles className="size-3.5" />
                {t("auth.noAccountPrompt")}
              </p>
            ) : null}
            <div className="mt-6">
              <RegisterForm next={sp.next} initialType={initialType} defaultIdentifier={sp.identifier} oauth={sp.oauth} />
            </div>
          </section>

          <aside className="hidden flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-6 text-white shadow-lift sm:p-7 lg:col-span-5 lg:flex">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
                <BadgeCheck className="size-3.5" />
                El-Khair DZ
              </span>
              <h2 className="mt-4 text-2xl font-extrabold leading-snug">{t("home.joinTitle")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-emerald-50/90">{t("home.joinDesc")}</p>
            </div>
            <ul className="space-y-3">
              {[
                { icon: FileHeart, title: t("auth.patientType"), text: t("auth.patientTypeDesc") },
                { icon: BadgeCheck, title: t("auth.donorType"), text: t("auth.donorTypeDesc") },
                { icon: GraduationCap, title: t("how.pillar1Title"), text: t("how.pillar1Desc") },
              ].map((item) => (
                <li key={item.title} className="rounded-2xl bg-white/10 p-3">
                  <p className="flex items-center gap-1.5 text-sm font-extrabold">
                    <item.icon className="size-4 text-amber-300" />
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-50/85">{item.text}</p>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
