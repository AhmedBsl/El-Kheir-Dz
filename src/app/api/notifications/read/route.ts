import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);

  const body = (await readJson(req)) as { id?: string; all?: boolean } | null;
  const db = await getDb();

  if (body?.all) {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    return ok({ ok: true });
  }

  if (body?.id && typeof body.id === "string") {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, body.id), eq(notifications.userId, user.id)));
    return ok({ ok: true });
  }

  return fail("INVALID_BODY", 400);
}
