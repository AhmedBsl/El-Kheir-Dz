import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { getDb } from "@/db";
import { payouts } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getCaseDetail } from "@/lib/cases";
import { getI18n } from "@/lib/i18n/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ReviewDesk,
  type ReviewCase,
  type ReviewMedia,
  type ReviewPayout,
} from "@/components/admin/review-desk";
import type { CaseStatus } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const STATUS_VARIANTS: Record<CaseStatus, "info" | "warning" | "success" | "danger" | "gold"> = {
  PENDING_REVIEW: "info",
  CHANGES_REQUESTED: "warning",
  ACTIVE: "success",
  REJECTED: "danger",
  COMPLETED: "gold",
};

export default async function AdminReviewCasePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/admin");
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));

  const { id } = await params;
  const detail = await getCaseDetail(id);
  if (!detail) notFound();

  const { t } = await getI18n();
  const db = await getDb();
  const payoutRows = await db
    .select()
    .from(payouts)
    .where(eq(payouts.caseId, detail.caseRow.id))
    .orderBy(desc(payouts.createdAt));

  const c = detail.caseRow;

  const kase: ReviewCase = {
    id: c.id,
    code: c.code,
    status: c.status,
    patientName: c.patientName,
    age: c.age,
    gender: c.gender,
    relation: c.relation,
    wilayaCode: c.wilayaCode,
    specialty: c.specialty,
    hospital: c.hospital,
    summary: c.summary,
    urgency: c.urgency,
    targetAmount: c.targetAmount,
    verifiedTargetAmount: c.verifiedTargetAmount,
    raisedAmount: c.raisedAmount,
    adminEvaluation: c.adminEvaluation,
    adminNote: c.adminNote,
    costItems: (c.costItems ?? []).map((item) => ({ labelFr: item.labelFr, labelAr: item.labelAr, amount: item.amount })),
    submittedAt: c.submittedAt.toISOString(),
    activatedAt: c.activatedAt ? c.activatedAt.toISOString() : null,
    completedAt: c.completedAt ? c.completedAt.toISOString() : null,
  };

  const media: ReviewMedia[] = detail.media.map((m) => ({
    id: m.id,
    kind: m.kind,
    url: m.url,
    caption: m.caption,
    isCover: m.isCover,
    blurred: m.blurred,
    redacted: m.redacted,
  }));

  const payoutList: ReviewPayout[] = payoutRows.map((p) => ({
    id: p.id,
    amount: p.amount,
    method: p.method,
    reference: p.reference,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    paidAt: p.paidAt ? p.paidAt.toISOString() : null,
  }));

  const isPublic = c.status === "ACTIVE" || c.status === "COMPLETED";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Button asChild variant="ghost" size="sm" className="-ms-2 mb-1">
            <Link href="/dashboard/admin/pending">
              <ArrowLeft className="size-3.5 rtl:rotate-180" />
              {t("ad.backToQueue")}
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold tracking-tight">{t("ad.reviewTitle")}</h2>
            <Badge variant={STATUS_VARIANTS[c.status]}>{t(`status.${c.status}`)}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t("ad.reviewSubtitle", { code: c.code, name: c.patientName })}</p>
        </div>
        {isPublic ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/patients/${c.id}`} target="_blank">
              <ExternalLink className="size-3.5" />
              {t("pd.viewPublicPage")}
            </Link>
          </Button>
        ) : null}
      </div>

      <ReviewDesk kase={kase} media={media} payouts={payoutList} owner={detail.owner} />
    </div>
  );
}
