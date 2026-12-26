import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { and, count, eq, or } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { getDb } from "@/db";
import { cases, payments } from "@/db/schema";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { AdminNav } from "@/components/admin/admin-nav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/admin");
  if (user.role !== "ADMIN") redirect(dashboardPathFor(user.role));

  const { t } = await getI18n();
  const db = await getDb();
  const [pendingRow] = await db
    .select({ n: count() })
    .from(cases)
    .where(or(eq(cases.status, "PENDING_REVIEW"), eq(cases.status, "CHANGES_REQUESTED")));
  const [proofsRow] = await db
    .select({ n: count() })
    .from(payments)
    .where(and(eq(payments.status, "PENDING"), or(eq(payments.method, "BARIDIMOB"), eq(payments.method, "CCP"))));

  return (
    <div className="container-page py-6 sm:py-8">
      <header className="mb-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary">
          <ShieldCheck className="size-3.5" />
          El-Khair DZ · Admin
        </span>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{t("ad.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("ad.subtitle")}</p>
      </header>
      <AdminNav initialPending={Number(pendingRow?.n ?? 0)} initialProofs={Number(proofsRow?.n ?? 0)} />
      <div className="mt-5">{children}</div>
    </div>
  );
}
