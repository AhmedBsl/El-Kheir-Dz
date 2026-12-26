import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { caseMedia } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getLatestCaseForOwner } from "@/lib/cases";
import { CaseWizard, type WizardExistingCase, type WizardExistingMedia } from "@/components/patient/case-wizard";

export const metadata: Metadata = {
  title: "Soumettre un dossier médical — El-Khair DZ",
};

export const dynamic = "force-dynamic";

export default async function PatientWizardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/patient/wizard");
  if (user.role !== "PATIENT") redirect(dashboardPathFor(user.role));

  const kase = await getLatestCaseForOwner(user.id);
  if (kase && (kase.status === "ACTIVE" || kase.status === "COMPLETED")) {
    redirect("/dashboard/patient");
  }

  let existing: WizardExistingCase | undefined;
  let media: WizardExistingMedia[] = [];

  if (kase) {
    existing = {
      id: kase.id,
      patientName: kase.patientName,
      age: kase.age,
      gender: kase.gender,
      relation: kase.relation,
      wilayaCode: kase.wilayaCode,
      specialty: kase.specialty,
      hospital: kase.hospital,
      summary: kase.summary,
      urgency: kase.urgency,
      targetAmount: kase.targetAmount,
      costItems: Array.isArray(kase.costItems) ? kase.costItems : [],
    };
    const db = await getDb();
    const rows = await db
      .select()
      .from(caseMedia)
      .where(eq(caseMedia.caseId, kase.id))
      .orderBy(asc(caseMedia.sortOrder), asc(caseMedia.createdAt));
    media = rows.map((m) => ({
      id: m.id,
      kind: m.kind,
      url: m.url,
      caption: m.caption,
      isCover: m.isCover,
      blurred: m.blurred,
    }));
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <CaseWizard existing={existing} existingMedia={media} />
    </div>
  );
}
