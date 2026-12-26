import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft, BadgeCheck, Clock3 } from "lucide-react";
import { getDb } from "@/db";
import { cases } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getPaymentWithDonor } from "@/lib/donations";
import { getI18n } from "@/lib/i18n/server";
import { amountToFrenchWords, formatDZD, formatDate } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/catalog";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = {
  title: "Reçu de don officiel — El-Khair DZ",
};

export const dynamic = "force-dynamic";

export default async function ReceiptPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/receipt/${paymentId}`)}`);

  const row = await getPaymentWithDonor(paymentId);
  if (!row) notFound();
  if (row.payment.donorId !== user.id && user.role !== "ADMIN") notFound();

  const payment = row.payment;
  const { t, lang } = await getI18n();

  let patientName: string | null = null;
  let caseCode: string | null = null;
  if (payment.patientId) {
    const db = await getDb();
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

  const isPaid = payment.status === "PAID";
  const methodFr = PAYMENT_METHOD_LABELS[payment.method].fr;
  const methodAr = PAYMENT_METHOD_LABELS[payment.method].ar;
  const amountFr = formatDZD(payment.amount, "fr");
  const amountAr = formatDZD(payment.amount, "ar");
  const ref = `EK-${payment.id.slice(0, 8).toUpperCase()}`;

  return (
    <div className="bg-slate-100 py-6 print:bg-white print:py-0 dark:bg-slate-950">
      <div className="container-page">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-2 print:hidden">
          <Button asChild variant="ghost" size="sm">
            <Link href={payment.mode === "DIRECT" && payment.patientId ? `/patients/${payment.patientId}` : "/dashboard/donor"}>
              <ArrowLeft className="size-4 rtl:rotate-180" />
              {t("receipt.back")}
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/donor">{t("receipt.back")}</Link>
            </Button>
            <PrintButton />
          </div>
        </div>

        {/* A4 sheet */}
        <article
          dir="ltr"
          className="relative mx-auto mt-4 max-w-[210mm] overflow-hidden rounded-2xl border border-slate-200 bg-white p-7 text-slate-900 shadow-xl sm:p-10 print:mt-0 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
        >
          <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-emerald-600 via-teal-500 to-amber-400" />

          {/* Header */}
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="flex items-center gap-3">
              <LogoMark size={52} />
              <div>
                <p className="text-xl font-extrabold tracking-tight text-emerald-800">El-Khair DZ</p>
                <p className="text-sm font-bold text-slate-500" dir="rtl">منصة الخير — التضامن الطبي الجزائري</p>
              </div>
            </div>
            <div className="text-end">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">{t("receipt.official")}</p>
              <p className="text-lg font-extrabold text-slate-700" dir="rtl">وصل رسمي للتبرع</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-600">{payment.receiptNumber ?? ref}</p>
            </div>
          </header>

          {/* Status strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {payment.isZakat ? (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">{t("receipt.zakat")} · زكاة</span>
              ) : null}
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
                {payment.mode === "POOL" ? t("receipt.pool") : t("receipt.direct")}
              </span>
            </div>
            {isPaid ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/30 bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white">
                <BadgeCheck className="size-4" />
                {t("receipt.paid")} · مدفوع
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
                <Clock3 className="size-4" />
                {t("receipt.notPaid")} · غير مؤكد
              </span>
            )}
          </div>

          {/* Bilingual key figures */}
          <section className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">{t("receipt.amount")}</p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums text-emerald-800">{amountFr}</p>
              <p className="mt-1 text-xs text-slate-500">{t("receipt.currencyLabel")}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4" dir="rtl">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">مبلغ التبرع</p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums text-emerald-800">{amountAr}</p>
              <p className="mt-1 text-xs text-slate-500">الدينار الجزائري</p>
            </div>
          </section>

          {/* Details table */}
          <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-sm">
              <tbody>
                <Row labelFr={t("receipt.number")} labelAr="رقم الوصل" value={payment.receiptNumber ?? ref} mono />
                <Row labelFr={t("receipt.reference")} labelAr="مرجع الدفع" value={ref} mono />
                <Row labelFr={t("receipt.date")} labelAr="تاريخ الدفع" value={payment.paidAt ? formatDate(payment.paidAt, lang) : formatDate(payment.createdAt, lang)} />
                <Row labelFr={t("receipt.donor")} labelAr="المتبرع" value={row.donorName} sub={row.donorEmail ?? undefined} />
                <Row
                  labelFr={t("receipt.mode")}
                  labelAr="الوجهة"
                  value={
                    payment.mode === "POOL"
                      ? `${t("receipt.pool")} — ${t("receipt.fundLine")}`
                      : `${t("receipt.direct")}${patientName ? ` — ${patientName}` : ""}`
                  }
                  sub={caseCode ? `${t("receipt.caseCode")} : ${caseCode}` : undefined}
                />
                <Row labelFr={t("receipt.method")} labelAr="وسيلة الدفع" value={`${methodFr} / ${methodAr}`} />
                <Row labelFr={t("receipt.amountWords")} labelAr="المبلغ بالحروف" value={`${amountToFrenchWords(payment.amount)}`} />
              </tbody>
            </table>
          </section>

          {!isPaid ? (
            <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
              {t("receipt.pendingNote")} — {payment.receiptNumber ? "" : "En attente de validation."}
            </p>
          ) : null}

          {/* Signature + stamp */}
          <section className="mt-8 flex flex-wrap items-end justify-between gap-6">
            <div className="min-w-48">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t("receipt.signature")}</p>
              <div className="mt-8 w-56 border-t border-dashed border-slate-400 pt-1.5 text-xs text-slate-400">
                El-Khair DZ — Administration
              </div>
            </div>
            <div
              className={`grid size-32 -rotate-6 place-items-center rounded-full border-4 text-center ${
                isPaid ? "border-emerald-600 text-emerald-700" : "border-slate-300 text-slate-400"
              }`}
              style={{ boxShadow: isPaid ? "inset 0 0 0 3px #fff, inset 0 0 0 5px rgba(5,150,105,.45)" : undefined }}
            >
              <div className="px-3">
                <p className="text-[11px] font-extrabold uppercase leading-tight tracking-wider">El-Khair DZ</p>
                <p className="mt-0.5 text-[9px] font-extrabold uppercase leading-tight">
                  {isPaid ? `${t("receipt.stamp")} · Reçu vérifié` : "En attente"}
                </p>
                <p className="mt-1 text-[9px] font-bold" dir="rtl">منصة الخير — الجزائر</p>
                <p className="mt-0.5 text-[8px] font-bold">{payment.receiptNumber ?? ref}</p>
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="mt-8 border-t border-slate-200 pt-4 text-center">
            <p className="text-sm font-extrabold text-emerald-800">{t("receipt.thanks")}</p>
            <p className="mt-0.5 text-sm font-bold text-slate-600" dir="rtl">{t("receipt.thanksAr")}</p>
            <p className="mt-2 text-[11px] font-semibold text-slate-500">{t("receipt.platform")} · {t("receipt.platformInfo")}</p>
            <p className="mt-1 text-[10px] text-slate-400">{t("receipt.page")} · {t("receipt.printHint")}</p>
          </footer>
        </article>
      </div>
    </div>
  );
}

function Row({
  labelFr,
  labelAr,
  value,
  sub,
  mono,
}: {
  labelFr: string;
  labelAr: string;
  value: string;
  sub?: string;
  mono?: boolean;
}) {
  return (
    <tr className="border-b border-slate-200 last:border-b-0">
      <th className="w-[38%] bg-slate-50 px-4 py-2.5 text-start align-top text-xs font-bold text-slate-600">
        <span className="block">{labelFr}</span>
        <span className="block text-[11px] font-semibold text-slate-400" dir="rtl" lang="ar">{labelAr}</span>
      </th>
      <td className="px-4 py-2.5 align-top">
        <span className={`block font-bold text-slate-800 ${mono ? "font-mono" : ""}`}>{value}</span>
        {sub ? <span className="mt-0.5 block text-xs text-slate-500">{sub}</span> : null}
      </td>
    </tr>
  );
}
