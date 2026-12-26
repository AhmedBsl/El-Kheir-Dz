import { count, countDistinct, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, payments } from "@/db/schema";

export type PublicStats = {
  activeCases: number;
  completedCases: number;
  totalRaised: number;
  donors: number;
  wilayas: number;
};

export async function getPublicStats(): Promise<PublicStats> {
  const db = await getDb();
  const [active] = await db.select({ n: count() }).from(cases).where(eq(cases.status, "ACTIVE"));
  const [done] = await db.select({ n: count() }).from(cases).where(eq(cases.status, "COMPLETED"));
  const visible = await db
    .select({ raised: cases.raisedAmount, wilaya: cases.wilayaCode })
    .from(cases)
    .where(inArray(cases.status, ["ACTIVE", "COMPLETED"]));
  const [donors] = await db
    .select({ n: countDistinct(payments.donorId) })
    .from(payments)
    .where(eq(payments.status, "PAID"));

  return {
    activeCases: Number(active?.n ?? 0),
    completedCases: Number(done?.n ?? 0),
    totalRaised: visible.reduce((s, r) => s + (r.raised || 0), 0),
    donors: Number(donors?.n ?? 0),
    wilayas: new Set(visible.map((r) => r.wilaya)).size,
  };
}
