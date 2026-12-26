import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, savedCases } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);
  if (kase.status !== "ACTIVE" && kase.status !== "COMPLETED") return fail("NOT_FOUND", 404);

  const body = (await readJson(req)) as { saved?: boolean } | null;
  const wantSaved = body?.saved !== false;

  if (wantSaved) {
    await db.insert(savedCases).values({ donorId: user.id, caseId: kase.id }).onConflictDoNothing();
  } else {
    await db.delete(savedCases).where(and(eq(savedCases.donorId, user.id), eq(savedCases.caseId, kase.id)));
  }

  return ok({ saved: wantSaved });
}
