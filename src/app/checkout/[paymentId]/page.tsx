import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { CheckCircle2, Clock, ReceiptText, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { getDb } from "@/db";
import { cases, payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { getPaymentWithDonor, markPaymentPaid } from "@/lib/donations";
import { getChargilyCheckout, isChargilyConfigured } from "@/lib/chargily";
import { formatDZD } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SandboxCheckout } from "@/components/checkout/sandbox-checkout";

export const metadata: Metadata = {
  title: "Paiement sécurisé — El-Khair DZ",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ paymentId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { paymentId } = await params;
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/checkout/${paymentId}`)}`);

  const row = await getPaymentWithDonor(paymentId);
  if (!row) notFound();
  if (row.payment.donorId !== user.id && user.role !== "ADMIN") notFound();

  let payment = row.payment;
  const db = await getDb();

  // When returning from Chargily Pay, reconcile the status in case the webhook is delayed.
  if (payment.status === "PENDING" && payment.provider === "chargily" && payment.providerRef && isChargilyConfigured()) {
    try {
      const chk = await getChargilyCheckout(payment.providerRef);
      if (chk?.status === "paid") {
        const paid = await markPaymentPaid(payment.id);
        if (paid.ok) payment = paid.payment;
      } else if (chk && (chk.status === "failed" || chk.status === "canceled")) {
        const [updated] = await db
          .update(payments)
          .set({ status: "FAILED", adminNote: `Chargily: ${chk.status}` })
          .where(and(eq(payments.id, payment.id), eq(payments.status, "PENDING")))
          .returning();
        if (updated) payment = updated;
      }
    } catch {
      /* ignore network errors */
    }
  }

  // Hosted Chargily checkout: forward the donor to the hosted page when still pending.
  if (
    payment.status === "PENDING" &&
    payment.provider === "chargily" &&
    payment.checkoutUrl &&
    /^https?:\/\//i.test(payment.checkoutUrl) &&
    !sp.status
  ) {
    redirect(payment.checkoutUrl);
  }

  let patientName: string | null = null;
  let caseCode: string | null = null;
  if (payment.patientId) {
    const [kase] = await db
      .select({ patientName: cases.patientName, code: cases.code })
      .from(cases)
      .where(eq(cases.id, payment.patientId))
      .limit(1);
    if (kase) {
      patientName = kase.patientName;
      caseCode = kase.code;
    }
  }

  const { t, lang } = await getI18n();
  const amountLabel = formatDZD(payment.amount, lang);
  const isCard = payment.method === "CIB" || payment.method === "EDAHABIA";

  return (
    <div className="pb-6">
      <section className="border-b border-border/60 bg-hero-mesh">
        <div className="container-page py-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
            <ShieldCheck className="size-3.5" />
            {t("checkout.walletTitle")}
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {payment.status === "PAID" ? t("checkout.successTitle") : t("checkout.title")}
          </h1>
        </div>
      </section>

      <div className="container-page mt-8">
        <div className="mx-auto max-w-lg">
          {payment.status === "PAID" ? (
            <div className="rounded-3xl border border-primary/25 bg-card p-6 text-center shadow-soft sm:p-8">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-9" />
              </span>
              <h2 className="mt-4 text-xl font-extrabold">{t("checkout.successTitle")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {payment.mode === "DIRECT"
                  ? t("checkout.successDesc", { amount: amountLabel })
                  : t("checkout.successPoolDesc", { amount: amountLabel })}
              </p>
              {payment.receiptNumber ? (
                <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-gold/40 bg-gold-soft/60 px-3 py-1.5 text-sm">
                  <ReceiptText className="size-4 text-amber-700 dark:text-amber-300" />
                  <span className="text-muted-foreground">{t("checkout.receiptNumber")} :</span>
                  <span dir="ltr" className="font-mono font-extrabold">{payment.receiptNumber}</span>
                </p>
              ) : null}
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button asChild size="lg">
                  <Link href={`/receipt/${payment.id}`}>
                    <ReceiptText className="size-4" />
                    {t("checkout.successReceipt")}
                  </Link>
                </Button>
                {payment.mode === "DIRECT" && payment.patientId ? (
                  <Button asChild size="lg" variant="outline">
                    <Link href={`/patients/${payment.patientId}`}>{t("checkout.successCase")}</Link>
                  </Button>
                ) : null}
                <Button asChild size="lg" variant="ghost">
                  <Link href="/">{t("checkout.successBack")}</Link>
                </Button>
              </div>
            </div>
          ) : payment.status === "FAILED" || payment.status === "REJECTED" ? (
            <div className="rounded-3xl border border-destructive/30 bg-card p-6 text-center shadow-soft sm:p-8">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-destructive/10 text-destructive">
                <XCircle className="size-9" />
              </span>
              <h2 className="mt-4 text-xl font-extrabold">
                {payment.status === "REJECTED" ? t("ad.status.REJECTED") : t("checkout.sandboxFail")}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {payment.adminNote ?? t("checkout.sandboxNotice")}
              </p>
              <p className="mt-3 text-sm font-bold">{amountLabel}</p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                {payment.mode === "DIRECT" && payment.patientId ? (
                  <Button asChild>
                    <Link href={`/patients/${payment.patientId}`}>{t("checkout.successCase")}</Link>
                  </Button>
                ) : null}
                <Button asChild variant="outline">
                  <Link href="/dashboard/donor">{t("receipt.back")}</Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/">{t("checkout.successBack")}</Link>
                </Button>
              </div>
            </div>
          ) : payment.status === "PENDING" && isCard && payment.provider === "sandbox" ? (
            <SandboxCheckout
              paymentId={payment.id}
              amount={payment.amount}
              method={payment.method as "CIB" | "EDAHABIA"}
              mode={payment.mode}
              caseCode={caseCode}
              patientName={patientName}
              holderName={row.donorName}
            />
          ) : payment.status === "PENDING" && isCard ? (
            <div className="rounded-3xl border border-border/70 bg-card p-6 text-center shadow-soft">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-300">
                <Clock className="size-7" />
              </span>
              <h2 className="mt-4 text-lg font-extrabold">{t("checkout.statusPending")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t("checkout.pendingDesc")}</p>
              {payment.checkoutUrl && /^https?:\/\//i.test(payment.checkoutUrl) ? (
                <Button asChild className="mt-5">
                  <a href={payment.checkoutUrl}>{t("checkout.payNow")}</a>
                </Button>
              ) : null}
              <div className="mt-4">
                <Button asChild variant="ghost">
                  <Link href="/dashboard/donor">{t("receipt.back")}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-border/70 bg-card p-6 text-center shadow-soft">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-300">
                <Smartphone className="size-7" />
              </span>
              <h2 className="mt-4 text-lg font-extrabold">{t("checkout.pendingTitle")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("checkout.pendingDesc")}</p>
              <p className="mt-3 inline-block rounded-xl border border-border/70 bg-muted/50 px-3 py-1.5 text-xs">
                {t("checkout.orderRef")} : <span dir="ltr" className="font-mono font-bold">EK-{payment.id.slice(0, 8).toUpperCase()}</span>
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
                <Button asChild>
                  <Link href="/dashboard/donor">{t("receipt.back")}</Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/">{t("checkout.successBack")}</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
