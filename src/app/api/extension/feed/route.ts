import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { cases } from "@/db/schema";
import { eq } from "drizzle-orm";
import { appUrl, cors } from "@/lib/api";
import { PLATFORM, urgencyWeight } from "@/lib/catalog";
import { progressPercent, remainingAmount } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Public feed consumed by the El-Khair DZ Chrome Extension.
 * STRICT TRUST GATE: only ACTIVE (admin-verified) cases are ever returned.
 */
export async function GET(req: Request) {
  const urgentOnly = new URL(req.url).searchParams.get("urgent") === "1";
  const db = await getDb();
  const rows = await db.select().from(cases).where(eq(cases.status, "ACTIVE"));

  const base = appUrl();
  let items = rows.map((c) => {
    const goal = c.verifiedTargetAmount ?? c.targetAmount;
    return {
      id: c.id,
      code: c.code,
      patientName: c.patientName,
      age: c.age,
      wilayaCode: c.wilayaCode,
      specialty: c.specialty,
      urgency: c.urgency,
      goal,
      raisedAmount: c.raisedAmount,
      percent: progressPercent(c.raisedAmount, goal),
      remaining: remainingAmount(c.raisedAmount, goal),
      activatedAt: c.activatedAt,
      url: `${base}/patients/${c.id}`,
      donateUrl: `${base}/patients/${c.id}#donate`,
    };
  });

  items.sort((a, b) => {
    const w = urgencyWeight(b.urgency) - urgencyWeight(a.urgency);
    if (w !== 0) return w;
    return (b.activatedAt?.getTime() ?? 0) - (a.activatedAt?.getTime() ?? 0);
  });

  if (urgentOnly) items = items.filter((i) => i.urgency === "URGENT_24H");

  const allUrgent = rows.filter((c) => c.urgency === "URGENT_24H").length;
  const almost = rows.filter((c) => progressPercent(c.raisedAmount, c.verifiedTargetAmount ?? c.targetAmount) >= PLATFORM.almostFundedPercent).length;

  const res = NextResponse.json({
    generatedAt: new Date().toISOString(),
    appUrl: base,
    stats: { active: rows.length, urgent: allUrgent, almostFunded: almost },
    items: items.slice(0, 40),
  });
  res.headers.set("Cache-Control", "no-store");
  return cors(res);
}

export async function OPTIONS() {
  return cors(new NextResponse(null, { status: 204 }));
}
