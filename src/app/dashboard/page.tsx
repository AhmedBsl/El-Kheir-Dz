import { redirect } from "next/navigation";
import { dashboardPathFor, getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardIndexPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  redirect(dashboardPathFor(user.role));
}
