import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, inArray } from "drizzle-orm";
import { ArrowUpRight, Clock, Hospital, MapPin, ShieldAlert, Stethoscope } from "lucide-react";
import { getDb } from "@/db";
import { cases } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { formatDate, formatDZD } from "@/lib/format";
import { wilayaName } from "@/lib/wilayas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/progress";

export const dynamic = "force-dynamic";

export default async function AdminPendingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/admin/pending");
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));

  const { t, lang } = await getI18n();
  const db = await getDb();
  const rows = await db
    .select()
    .from(cases)
    .where(inArray(cases.status, ["PENDING_REVIEW", "CHANGES_REQUESTED"]))
    .orderBy(asc(cases.submittedAt));

  const rank = (s: string) => (s === "PENDING_REVIEW" ? 0 : 1);
  const queue = [...rows].sort((a, b) => rank(a.status) - rank(b.status));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">{t("ad.pendingTitle")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("ad.pendingSubtitle")}</p>
        </div>
        {queue.length > 0 ? <Badge variant="warning">{t("ad.pendingBadge", { count: queue.length })}</Badge> : null}
      </div>

      {queue.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert className="size-6" />}
          title={t("ad.pendingEmpty")}
          description={t("ad.pendingEmptyDesc")}
        />
      ) : (
        <ul className="space-y-3">
          {queue.map((c) => (
            <li key={c.id} className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold">{c.patientName}</h3>
                    <span className="font-mono text-xs font-semibold text-muted-foreground">{c.code}</span>
                    <Badge variant={c.status === "CHANGES_REQUESTED" ? "warning" : "info"}>
                      {c.status === "CHANGES_REQUESTED" ? t("ad.queueChanges") : t(`status.${c.status}`)}
                    </Badge>
                    <Badge variant="outline">{t(`urgency.${c.urgency}`)}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Stethoscope className="size-3.5" />
                      {t(`specialty.${c.specialty}`)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5" />
                      {wilayaName(c.wilayaCode, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Hospital className="size-3.5" />
                      {c.hospital}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5" />
                      {t("ad.pendingSince", { when: formatDate(c.submittedAt, lang) })}
                    </span>
                  </div>
                  {c.adminNote && c.status === "CHANGES_REQUESTED" ? (
                    <p className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3 text-xs leading-relaxed">
                      <span className="font-bold">{t("ad.noteLabel")}: </span>
                      {c.adminNote}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <p className="text-lg font-extrabold tabular-nums">{formatDZD(c.targetAmount, lang)}</p>
                  <Button asChild size="sm">
                    <Link href={`/dashboard/admin/cases/${c.id}`}>
                      {t("ad.review")}
                      <ArrowUpRight className="size-3.5 rtl:rotate-180" />
                    </Link>
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
