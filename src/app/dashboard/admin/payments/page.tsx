import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, count, desc, eq } from "drizzle-orm";
import { ArrowUpRight, Clock, ImageIcon, ReceiptText, UserRound } from "lucide-react";
import { getDb } from "@/db";
import { cases, payments, users } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { formatDateTime, formatDZD } from "@/lib/format";
import { PAYMENT_METHOD_LABELS, type PaymentStatus } from "@/lib/catalog";
import { Badge } from "@/components/ui/badge";
import { PaymentActions, PaymentSyncButton } from "@/components/admin/payment-actions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_VARIANTS: Record<PaymentStatus, "warning" | "success" | "danger"> = {
  PENDING: "warning",
  PAID: "success",
  REJECTED: "danger",
  FAILED: "danger",
};

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/admin/payments");
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));

  const { t, lang } = await getI18n();
  const sp = await searchParams;
  const tab: "pending" | "all" = sp.tab === "all" ? "all" : "pending";

  const db = await getDb();
  const pendingWhere = eq(payments.status, "PENDING");

  const [pendingCountRow, rows] = await Promise.all([
    db.select({ n: count() }).from(payments).where(pendingWhere),
    db
      .select({
        payment: payments,
        donorName: users.fullName,
        donorEmail: users.email,
        donorPhone: users.phone,
        caseCode: cases.code,
        patientName: cases.patientName,
      })
      .from(payments)
      .innerJoin(users, eq(payments.donorId, users.id))
      .leftJoin(cases, eq(payments.patientId, cases.id))
      .where(tab === "pending" ? pendingWhere : undefined)
      .orderBy(tab === "pending" ? asc(payments.createdAt) : desc(payments.createdAt))
      .limit(tab === "pending" ? 100 : 150),
  ]);

  const pendingCount = Number(pendingCountRow[0]?.n ?? 0);
  const tabs = [
    { key: "pending", href: "/dashboard/admin/payments", label: t("ad.paymentsPendingTab", { count: pendingCount }) },
    { key: "all", href: "/dashboard/admin/payments?tab=all", label: t("ad.paymentsAllTab") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">{t("ad.paymentsTitle")}</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t("ad.paymentsSubtitle")}</p>
        </div>
        <Badge variant={pendingCount > 0 ? "danger" : "muted"}>{t("ad.paymentsPendingTab", { count: pendingCount })}</Badge>
      </div>

      <PaymentSyncButton />

      <nav className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card p-1.5 shadow-soft">
        {tabs.map((tb) => (
          <Link
            key={tb.key}
            href={tb.href}
            className={cn(
              "whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-colors",
              tab === tb.key
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {tb.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center text-sm text-muted-foreground">
          {t("ad.paymentsEmpty")}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => {
            const p = row.payment;
            return (
              <li key={p.id} className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
                        <UserRound className="size-3.5 text-muted-foreground" />
                        {row.donorName}
                      </span>
                      {p.isAnonymous ? <Badge variant="muted">{t("common.anonymous")}</Badge> : null}
                      {p.isZakat ? <Badge variant="gold">{t("checkout.isZakat")}</Badge> : null}
                      <Badge variant={STATUS_VARIANTS[p.status]}>{t(`ad.status.${p.status}`)}</Badge>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {formatDateTime(p.createdAt, lang)}
                      </span>
                      <span>{row.donorEmail ?? row.donorPhone ?? "—"}</span>
                      {p.receiptNumber ? <span className="font-mono">{p.receiptNumber}</span> : null}
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <Badge variant="outline">{PAYMENT_METHOD_LABELS[p.method][lang]}</Badge>
                      <Badge variant="soft">{t(`ad.mode.${p.mode}`)}</Badge>
                      <span className="font-mono text-[10px] text-muted-foreground">{p.provider}</span>
                      <span className="text-muted-foreground">·</span>
                      {p.patientId && row.caseCode ? (
                        <Link
                          href={`/dashboard/admin/cases/${p.patientId}`}
                          className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                        >
                          {row.patientName} ({row.caseCode})
                          <ArrowUpRight className="size-3 rtl:rotate-180" />
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </p>
                    {p.adminNote ? (
                      <p className="rounded-xl border border-border/70 bg-muted/40 p-2 text-[11px] text-muted-foreground">
                        {p.adminNote}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <p className="text-lg font-extrabold tabular-nums">{formatDZD(p.amount, lang)}</p>
                    {p.receiptImageUrl ? (
                      <a
                        href={p.receiptImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-muted/30 p-1.5 pe-2.5 text-[11px] font-bold text-primary transition-colors hover:bg-accent"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.receiptImageUrl}
                          alt={t("ad.paymentReceipt")}
                          className="size-9 rounded-lg object-cover"
                        />
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="size-3" />
                          {t("ad.viewImage")}
                        </span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <ReceiptText className="size-3" />
                        {t("ad.noReceipt")}
                      </span>
                    )}
                    {p.status === "PENDING" ? <PaymentActions paymentId={p.id} method={p.method} /> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
