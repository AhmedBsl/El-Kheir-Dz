"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, HandHeart, Loader2, ShieldCheck, UserRoundPlus } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { AuthDivider, GoogleButton, oauthErrorKey } from "@/components/auth/google-button";
import { WILAYAS, wilayaName } from "@/lib/wilayas";
import { normalizeEmail, normalizePhone } from "@/lib/validation";
import { cn, safeRedirectPath } from "@/lib/utils";

export function RegisterForm({
  next,
  initialType = "DONOR",
  defaultIdentifier,
  oauth,
}: {
  next?: string;
  initialType?: "DONOR" | "PATIENT";
  defaultIdentifier?: string;
  oauth?: string;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();

  const looksEmail = defaultIdentifier?.includes("@") ?? false;
  const looksPhone = Boolean(defaultIdentifier && !looksEmail);

  const [accountType, setAccountType] = useState<"DONOR" | "PATIENT">(initialType);
  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [email, setEmail] = useState(looksEmail ? defaultIdentifier! : "");
  const [phone, setPhone] = useState(looksPhone ? defaultIdentifier! : "");
  const [wilaya, setWilaya] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const key = oauthErrorKey(oauth);
    return key ? t(key) : null;
  });

  const target = safeRedirectPath(next, "");
  const googleHref = `/api/auth/google?from=register&type=${accountType}${target ? `&next=${encodeURIComponent(target)}` : ""}`;
  const hasIdentifierInput = email.trim().length > 0 || phone.trim().length > 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError(t("auth.nameRequired"));
      return;
    }
    if (!hasIdentifierInput) {
      setError(t("auth.emailOrPhoneRequired"));
      return;
    }
    if (email.trim() && !normalizeEmail(email)) {
      setError(t("auth.emailInvalid"));
      return;
    }
    if (phone.trim() && !normalizePhone(phone)) {
      setError(t("auth.phoneInvalid"));
      return;
    }
    if (password.length < 6) {
      setError(t("auth.passwordTooShort"));
      return;
    }
    if (password !== confirm) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          accountType,
          email: email.trim(),
          phone: phone.trim(),
          password,
          wilayaCode: wilaya ? Number(wilaya) : null,
          organization: organization.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as { redirect?: string; error?: string } | null;
      if (!res.ok) {
        const code = data?.error ?? "";
        let msg = t("common.error");
        if (code === "EMAIL_TAKEN" || code === "PHONE_TAKEN" || code === "IDENTIFIER_TAKEN") msg = t("auth.accountExists");
        else if (code === "INVALID_EMAIL") msg = t("auth.emailInvalid");
        else if (code === "INVALID_PHONE") msg = t("auth.phoneInvalid");
        else if (code === "IDENTIFIER_REQUIRED") msg = t("auth.emailOrPhoneRequired");
        setError(msg);
        return;
      }
      toast.success(t("auth.registerSuccess"));
      router.push(target || data?.redirect || "/dashboard");
      router.refresh();
    } catch {
      setError(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  const typeCard = (active: boolean) =>
    cn(
      "rounded-2xl border p-3 text-start transition-all",
      active
        ? "border-primary bg-primary-soft shadow-[0_0_0_1px_var(--color-primary)]"
        : "border-border bg-card hover:border-primary/40 hover:bg-accent/40",
    );

  return (
    <div className="space-y-5">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <p className="mb-1.5 text-sm font-semibold">{t("auth.accountType")}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setAccountType("DONOR")} className={typeCard(accountType === "DONOR")}>
              <span className="flex items-center gap-1.5 text-sm font-extrabold">
                <HandHeart className="size-4 text-primary" />
                {t("auth.donorType")}
              </span>
              <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{t("auth.donorTypeDesc")}</span>
            </button>
            <button type="button" onClick={() => setAccountType("PATIENT")} className={typeCard(accountType === "PATIENT")}>
              <span className="flex items-center gap-1.5 text-sm font-extrabold">
                <UserRoundPlus className="size-4 text-primary" />
                {t("auth.patientType")}
              </span>
              <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{t("auth.patientTypeDesc")}</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <GoogleButton href={googleHref} label={t("auth.googleRegister")} />
          <AuthDivider label={t("common.or")} />
        </div>

        <div>
          <Label htmlFor="reg-name" className="mb-1.5">{t("auth.fullName")}</Label>
          <Input id="reg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={t("auth.fullNamePh")} className="h-11" autoComplete="name" />
        </div>

        {accountType === "DONOR" ? (
          <div>
            <Label htmlFor="reg-org" className="mb-1.5">
              <Building2 className="size-3.5 text-muted-foreground" />
              {t("auth.fullNameOrg")}
            </Label>
            <Input id="reg-org" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder={t("auth.fullNameOrgPh")} className="h-11" />
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="reg-email" className="mb-1.5">{t("common.email")}</Label>
            <Input id="reg-email" dir="ltr" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.emailPh")} className="h-11" />
          </div>
          <div>
            <Label htmlFor="reg-phone" className="mb-1.5">{t("common.phone")}</Label>
            <Input id="reg-phone" dir="ltr" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("auth.phonePh")} className="h-11" />
          </div>
        </div>
        <p className="-mt-2 text-[11px] text-muted-foreground">{t("auth.phoneHint")}</p>

        <div>
          <Label htmlFor="reg-wilaya" className="mb-1.5">{t("auth.wilaya")}</Label>
          <Select id="reg-wilaya" value={wilaya} onChange={(e) => setWilaya(e.target.value)} className="h-11">
            <option value="">{t("auth.wilayaPh")}</option>
            {WILAYAS.map((w) => (
              <option key={w.code} value={w.code}>
                {String(w.code).padStart(2, "0")} — {wilayaName(w.code, lang)}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="reg-password" className="mb-1.5">{t("common.password")}</Label>
            <Input id="reg-password" dir="ltr" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("auth.passwordPh")} className="h-11" />
          </div>
          <div>
            <Label htmlFor="reg-confirm" className="mb-1.5">{t("auth.confirmPassword")}</Label>
            <Input id="reg-confirm" dir="ltr" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={t("auth.passwordPh")} className="h-11" />
          </div>
        </div>

        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">{error}</p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <UserRoundPlus className="size-4" />}
          {t("auth.registerCta")}
        </Button>

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
          {t("auth.secureNote")}
        </p>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        {t("auth.haveAccount")}{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="inline-flex items-center gap-1 font-bold text-primary hover:underline">
          {t("common.login")}
          <ArrowRight className="size-3 rtl:rotate-180" />
        </Link>
      </p>
    </div>
  );
}
