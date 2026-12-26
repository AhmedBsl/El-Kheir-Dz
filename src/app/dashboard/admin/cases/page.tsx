import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, FolderKanban, MapPin, Search, Stethoscope } from "lucide-react";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getAllCasesForAdmin, caseGoal } from "@/lib/cases";
import { getI18n } from "@/lib/i18n/server";
import { formatShortDate, formatDZD, progressPercent } from "@/lib/format";
import { wilayaName } from "@/lib/wilayas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, Progress } from "@/components/ui/progress";
import type { CaseStatus } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const STATUSES: CaseStatus[] = ["PENDING_REVIEW", "CHANGES_REQUESTED", "ACTIVE", "REJECTED", "COMPLETED"];

const STATUS_VARIANTS: Record<CaseStatus, "info" | "warning" | "success" | "danger" | "gold"> = {
  PENDING_REVIEW: "info",
  CHANGES_REQUESTED: "warning",
  ACTIVE: "success",
  REJECTED: "danger",
  COMPLETED: "gold",
};

export default async function AdminCasesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/admin/cases");
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));

  const { t, lang } = await getI18n();
  const sp = await searchParams;
  const statusFilter = STATUSES.includes(sp.status as CaseStatus) ? (sp.status as CaseStatus) : "";
  const q = (sp.q ?? "").trim();

  const all = await getAllCasesForAdmin();
  const needle = q.toLowerCase();
  const rows = all.filter((c) => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (needle) {
      const hay = `${c.patientName} ${c.code} ${c.hospital}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">{t("ad.casesTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("ad.casesSubtitle")}</p>
        </div>
        <Badge variant="muted">{t("ad.totalCases", { count: rows.length })}</Badge>
      </div>

      <form method="get" className="flex flex-col gap-2 rounded-3xl border border-border/70 bg-card p-3 shadow-soft sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder={t("ad.casesSearchPh")} className="ps-9" />
        </div>
        <Select name="status" defaultValue={statusFilter} className="sm:w-56" aria-label={t("ad.statusLabel")}>
          <option value="">{t("ad.filterAllStatuses")}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="outline">
          <Search className="size-4" />
          {t("common.search")}
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState icon={<FolderKanban className="size-6" />} title={t("ad.casesEmpty")} />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((c) => {
            const goal = caseGoal(c);
            const pct = progressPercent(c.raisedAmount, goal);
            return (
              <li key={c.id} className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold">{c.patientName}</h3>
                      <span className="font-mono text-[11px] font-semibold text-muted-foreground">{c.code}</span>
                      <Badge variant={STATUS_VARIANTS[c.status]}>{t(`status.${c.status}`)}</Badge>
                      <Badge variant="outline">{t(`urgency.${c.urgency}`)}</Badge>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Stethoscope className="size-3" />
                        {t(`specialty.${c.specialty}`)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" />
                        {wilayaName(c.wilayaCode, lang)}
                      </span>
                      <span>{formatShortDate(c.submittedAt, lang)}</span>
                    </div>
                    <div className="mt-2.5 flex max-w-md items-center gap-2">
                      <Progress value={pct} className="h-1.5" />
                      <span className="w-10 shrink-0 text-end text-[11px] font-bold tabular-nums">{pct}%</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <p className="text-sm font-extrabold tabular-nums">{formatDZD(goal, lang)}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">{formatDZD(c.raisedAmount, lang)}</p>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/dashboard/admin/cases/${c.id}`}>
                        {t("ad.review")}
                        <ArrowUpRight className="size-3.5 rtl:rotate-180" />
                      </Link>
                    </Button>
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
