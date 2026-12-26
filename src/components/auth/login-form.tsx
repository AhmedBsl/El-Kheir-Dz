"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Loader2, LogIn, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { AuthDivider, GoogleButton, oauthErrorKey } from "@/components/auth/google-button";
import { DEMO_ACCOUNTS } from "@/lib/catalog";
import { safeRedirectPath } from "@/lib/utils";

export function LoginForm({ next, initialIdentifier, oauth }: { next?: string; initialIdentifier?: string; oauth?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [identifier, setIdentifier] = useState(initialIdentifier ?? "");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const key = oauthErrorKey(oauth);
    return key ? t(key) : null;
  });

  const target = safeRedirectPath(next, "");
  const googleHref = `/api/auth/google?from=login${target ? `&next=${encodeURIComponent(target)}` : ""}`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError(t("auth.emailOrPhoneRequired"));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = (await res.json().catch(() => null)) as { redirect?: string; error?: string } | null;
      if (!res.ok) {
        setError(data?.error === "INVALID_CREDENTIALS" ? t("auth.invalidCredentials") : data?.error ?? t("common.error"));
        return;
      }
      toast.success(t("auth.loginSuccess"));
      router.push(target || data?.redirect || "/dashboard");
      router.refresh();
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  const demos: { key: "admin" | "donor" | "patient"; label: string; email: string }[] = [
    { key: "admin", label: t("auth.demoAdmin"), email: DEMO_ACCOUNTS.admin.email },
    { key: "donor", label: t("auth.demoDonor"), email: DEMO_ACCOUNTS.donor.email },
    { key: "patient", label: t("auth.demoPatient"), email: DEMO_ACCOUNTS.patient.email },
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <GoogleButton href={googleHref} label={t("auth.googleLogin")} />
        <AuthDivider label={t("common.or")} />
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="login-identifier" className="mb-1.5">{t("auth.identifier")}</Label>
          <Input
            id="login-identifier"
            dir="ltr"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={t("auth.identifierPh")}
            className="h-11"
            aria-invalid={Boolean(error)}
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <Label htmlFor="login-password">{t("common.password")}</Label>
            <button type="button" onClick={() => setShow((s) => !s)} className="text-[11px] font-bold text-primary hover:underline">
              {show ? "Masquer" : "Afficher"}
            </button>
          </div>
          <Input
            id="login-password"
            dir="ltr"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("auth.passwordPh")}
            className="h-11"
            aria-invalid={Boolean(error)}
          />
        </div>

        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">{error}</p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
          {t("auth.loginCta")}
        </Button>
      </form>

      <div className="rounded-2xl border border-gold/35 bg-gold-soft/50 p-4">
        <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
          <Sparkles className="size-3.5" />
          {t("auth.demoTitle")}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{t("auth.demoHint")}</p>
        <div className="mt-2.5 grid gap-2">
          {demos.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => {
                setIdentifier(DEMO_ACCOUNTS[d.key].email);
                setPassword(DEMO_ACCOUNTS[d.key].password);
                setError(null);
              }}
              className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card px-3 py-2 text-start text-xs transition-colors hover:border-primary/40 hover:bg-accent/50"
            >
              <span className="flex min-w-0 items-center gap-2">
                {d.key === "admin" ? <ShieldCheck className="size-4 shrink-0 text-primary" /> : d.key === "patient" ? <UserRound className="size-4 shrink-0 text-primary" /> : <KeyRound className="size-4 shrink-0 text-primary" />}
                <span className="min-w-0">
                  <span className="block font-extrabold">{d.label}</span>
                  <span dir="ltr" className="block truncate font-mono text-[10px] text-muted-foreground">{d.email}</span>
                </span>
              </span>
              <span className="shrink-0 rounded-lg bg-primary-soft px-2 py-1 text-[10px] font-extrabold text-primary">{t("auth.use")}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {t("auth.noAccount")}{" "}
          <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="inline-flex items-center gap-1 font-bold text-primary hover:underline">
            {t("common.register")}
            <ArrowRight className="size-3 rtl:rotate-180" />
          </Link>
        </span>
        <Link href={`/register?type=PATIENT${next ? `&next=${encodeURIComponent(next)}` : ""}`} className="font-bold text-primary hover:underline">
          {t("auth.createPatientAccount")}
        </Link>
      </div>
    </div>
  );
}
