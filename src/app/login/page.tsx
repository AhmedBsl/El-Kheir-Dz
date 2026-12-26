import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HandHeart, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { getCurrentUser, dashboardPathFor } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { safeRedirectPath } from "@/lib/utils";
import { LogoMark } from "@/components/logo";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Connexion — El-Khair DZ",
};

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; identifier?: string; oauth?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const target = safeRedirectPath(sp.next, "");
  if (user) redirect(target || dashboardPathFor(user.role));

  const { t } = await getI18n();

  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-hero-mesh" />
      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-border/70 bg-card p-6 shadow-lift sm:p-8 lg:col-span-7">
            <div className="flex items-center gap-2.5">
              <LogoMark size={40} />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">El-Khair DZ</p>
                <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">{t("auth.loginTitle")}</h1>
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("auth.loginSubtitle")}</p>
            <div className="mt-6">
              <LoginForm next={sp.next} initialIdentifier={sp.identifier} oauth={sp.oauth} />
            </div>
          </section>

          <aside className="hidden flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-6 text-white shadow-lift sm:p-7 lg:col-span-5 lg:flex">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
                <Sparkles className="size-3.5" />
                {t("app.tagline") ?? "El-Khair DZ"}
              </span>
              <h2 className="mt-4 text-2xl font-extrabold leading-snug">{t("home.heroTitle")}</h2>
              <p className="mt-2 text-sm text-emerald-50/90">{t("app.description")}</p>
            </div>
            <ul className="space-y-3">
              {[
                { icon: ShieldCheck, text: t("home.trust1Desc") },
                { icon: HandHeart, text: t("home.trust2Desc") },
                { icon: Lock, text: t("auth.secureNote") },
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 rounded-2xl bg-white/10 p-3 text-xs leading-relaxed">
                  <item.icon className="mt-0.5 size-4 shrink-0 text-amber-300" />
                  {item.text}
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
