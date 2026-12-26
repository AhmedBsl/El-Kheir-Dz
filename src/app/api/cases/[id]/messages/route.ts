import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cases, messages } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { notifyUser } from "@/lib/notifications";
import { firstZodError, messageSchema } from "@/lib/validation";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);
  if (kase.status !== "ACTIVE" && kase.status !== "COMPLETED") return fail("NOT_FOUND", 404);

  const body = await readJson(req);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const [message] = await db
    .insert(messages)
    .values({
      caseId: kase.id,
      donorId: user.id,
      displayName: parsed.data.isAnonymous ? null : user.fullName,
      isAnonymous: parsed.data.isAnonymous,
      body: parsed.data.body,
    })
    .returning();

  if (user.id !== kase.ownerId) {
    await notifyUser(db, kase.ownerId, {
      type: "case_message",
      titleFr: "Nouveau message d'encouragement",
      titleAr: "رسالة تشجيعية جديدة",
      bodyFr: parsed.data.isAnonymous
        ? `Un donateur anonyme a laissé un message sur le dossier ${kase.code}.`
        : `${user.fullName} a laissé un message sur le dossier ${kase.code}.`,
      bodyAr: parsed.data.isAnonymous
        ? `ترك متبرع مجهول رسالة على الملف ${kase.code}.`
        : `ترك ${user.fullName} رسالة على الملف ${kase.code}.`,
      link: `/patients/${kase.id}#wall`,
    });
  }

  return ok({ message }, 201);
}
