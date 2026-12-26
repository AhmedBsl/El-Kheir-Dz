import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { runPoolDistribution } from "@/lib/fund";
import { distributeSchema, firstZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Company General Fund Auto-Distributor Engine — 1-click smart distribution. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  if (user.role !== "ADMIN") return fail("FORBIDDEN", 403);

  const body = await readJson(req);
  const parsed = distributeSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const result = await runPoolDistribution({
    method: parsed.data.method,
    amount: parsed.data.amount ?? null,
    note: parsed.data.note ?? null,
    adminId: user.id,
  });

  if (!result.ok) {
    const status = result.error === "NO_BALANCE" || result.error === "NO_ACTIVE_CASES" ? 409 : 400;
    return fail(result.error, status);
  }

  return ok({
    distributionId: result.distributionId,
    amount: result.amount,
    allocatedCount: result.allocatedCount,
    plan: result.plan,
  });
}
