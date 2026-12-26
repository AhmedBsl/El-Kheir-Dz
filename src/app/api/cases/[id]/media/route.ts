import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { caseMedia, cases } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { MEDIA_KIND_VALUES, mediaInputSchema, firstZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);

  const isOwner = kase.ownerId === user.id;
  const isAdmin = user.role === "ADMIN";
  if (!isOwner && !isAdmin) return fail("FORBIDDEN", 403);
  if (isOwner && !isAdmin && (kase.status === "ACTIVE" || kase.status === "COMPLETED")) {
    return fail("CASE_LOCKED", 409);
  }

  const body = await readJson(req);
  const parsed = mediaInputSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const [c] = await db.select({ n: count() }).from(caseMedia).where(eq(caseMedia.caseId, kase.id));
  const sortOrder = Number(c?.n ?? 0);

  if (parsed.data.isCover) {
    await db.update(caseMedia).set({ isCover: false }).where(eq(caseMedia.caseId, kase.id));
  }

  const [media] = await db
    .insert(caseMedia)
    .values({
      caseId: kase.id,
      kind: parsed.data.kind,
      url: parsed.data.url,
      storageKey: parsed.data.storageKey ?? null,
      caption: parsed.data.caption ?? null,
      isCover: parsed.data.isCover ?? false,
      blurred: parsed.data.blurred ?? false,
      sortOrder,
    })
    .returning();

  return ok({ media }, 201);
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);
  const { id } = await ctx.params;

  const db = await getDb();
  const [kase] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
  if (!kase) return fail("NOT_FOUND", 404);

  const isOwner = kase.ownerId === user.id;
  const isAdmin = user.role === "ADMIN";
  if (!isOwner && !isAdmin) return fail("FORBIDDEN", 403);

  const body = (await readJson(req)) as {
    mediaId?: string;
    kind?: string;
    caption?: string | null;
    redacted?: boolean;
    blurred?: boolean;
    isCover?: boolean;
    remove?: boolean;
    url?: string;
    storageKey?: string | null;
  } | null;
  if (!body?.mediaId) return fail("MEDIA_ID_REQUIRED", 422);

  const [media] = await db
    .select()
    .from(caseMedia)
    .where(and(eq(caseMedia.id, body.mediaId), eq(caseMedia.caseId, kase.id)))
    .limit(1);
  if (!media) return fail("NOT_FOUND", 404);

  if (body.remove) {
    if (!isAdmin && !isOwner) return fail("FORBIDDEN", 403);
    await db.delete(caseMedia).where(eq(caseMedia.id, media.id));
    return ok({ removed: true });
  }

  const patch: Partial<typeof caseMedia.$inferInsert> = {};
  if (typeof body.redacted === "boolean" && isAdmin) patch.redacted = body.redacted;
  if (typeof body.blurred === "boolean" && (isAdmin || isOwner)) patch.blurred = body.blurred;
  if (typeof body.caption === "string" || body.caption === null) {
    if (isAdmin || isOwner) patch.caption = body.caption ? body.caption.slice(0, 200) : null;
  }
  if (typeof body.kind === "string" && (MEDIA_KIND_VALUES as readonly string[]).includes(body.kind) && isAdmin) {
    patch.kind = body.kind as (typeof MEDIA_KIND_VALUES)[number];
  }
  if (body.isCover === true && (isAdmin || isOwner)) {
    await db.update(caseMedia).set({ isCover: false }).where(eq(caseMedia.caseId, kase.id));
    patch.isCover = true;
  } else if (body.isCover === false && (isAdmin || isOwner)) {
    patch.isCover = false;
  }

  // Admin redaction: replace the stored image with a redacted copy.
  if (isAdmin && typeof body.url === "string" && body.url.trim()) {
    patch.url = body.url.trim().slice(0, 1000);
    if (typeof body.storageKey === "string") patch.storageKey = body.storageKey.slice(0, 300) || null;
  }

  if (Object.keys(patch).length === 0) return ok({ media });

  const [updated] = await db.update(caseMedia).set(patch).where(eq(caseMedia.id, media.id)).returning();
  return ok({ media: updated });
}
