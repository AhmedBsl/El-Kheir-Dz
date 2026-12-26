import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { firstZodError, pushSubscribeSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);

  const body = (await readJson(req)) as { unsubscribe?: boolean; endpoint?: string; keys?: unknown } | null;
  if (!body || typeof body.endpoint !== "string" || body.endpoint.length < 10) return fail("INVALID_BODY", 422);

  const db = await getDb();

  if (body.unsubscribe) {
    await db
      .delete(pushSubscriptions)
      .where(and(eq(pushSubscriptions.endpoint, body.endpoint), eq(pushSubscriptions.userId, user.id)));
    return ok({ ok: true, subscribed: false });
  }

  const parsed = pushSubscribeSchema.safeParse({ endpoint: body.endpoint, keys: body.keys });
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, parsed.data.endpoint));
  await db.insert(pushSubscriptions).values({
    userId: user.id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  });
  return ok({ ok: true, subscribed: true }, 201);
}
