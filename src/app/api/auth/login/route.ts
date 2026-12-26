import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, dashboardPathFor, verifyPassword } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { firstZodError, loginSchema, normalizeIdentifier } from "@/lib/validation";

export async function POST(req: Request) {
  const body = await readJson(req);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const ident = normalizeIdentifier(parsed.data.identifier);
  if (!ident) return fail("INVALID_CREDENTIALS", 401);

  const db = await getDb();
  const condition = ident.email ? eq(users.email, ident.email) : eq(users.phone, ident.phone!);
  const [user] = await db.select().from(users).where(condition).limit(1);
  if (!user) return fail("INVALID_CREDENTIALS", 401);

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) return fail("INVALID_CREDENTIALS", 401);

  await createSession(user.id);
  return ok({
    user: { id: user.id, role: user.role, fullName: user.fullName },
    redirect: dashboardPathFor(user.role),
  });
}
