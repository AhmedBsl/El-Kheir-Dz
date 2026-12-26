import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, dashboardPathFor, hashPassword, SESSION_COOKIE } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { firstZodError, normalizeEmail, normalizePhone, registerSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const body = await readJson(req);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) return fail(firstZodError(parsed.error), 422);

  const data = parsed.data;
  let email: string | null = null;
  let phone: string | null = null;

  if (data.email) {
    email = normalizeEmail(data.email);
    if (!email) return fail("INVALID_EMAIL", 422, { field: "email" });
  }
  if (data.phone) {
    phone = normalizePhone(data.phone);
    if (!phone) return fail("INVALID_PHONE", 422, { field: "phone" });
  }
  if (!email && !phone) return fail("IDENTIFIER_REQUIRED", 422);

  const db = await getDb();
  if (email) {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) return fail("EMAIL_TAKEN", 409, { field: "email" });
  }
  if (phone) {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
    if (existing.length > 0) return fail("PHONE_TAKEN", 409, { field: "phone" });
  }

  const passwordHash = await hashPassword(data.password);
  const store = await cookies();
  const preferredLang = store.get("ek_lang")?.value === "fr" ? "fr" : "ar";

  let created;
  try {
    [created] = await db
      .insert(users)
      .values({
        role: data.accountType,
        fullName: data.fullName,
        email,
        phone,
        passwordHash,
        wilayaCode: data.wilayaCode ?? null,
        organization: data.organization ? data.organization : null,
        preferredLang,
      })
      .returning();
  } catch (err) {
    const code = (err as { code?: string; cause?: { code?: string } }).code ?? (err as { cause?: { code?: string } }).cause?.code;
    if (code === "23505" || /unique/i.test(String((err as Error).message))) {
      return fail("IDENTIFIER_TAKEN", 409);
    }
    console.error("[register] failed:", err);
    return fail("SERVER_ERROR", 500);
  }

  await createSession(created.id);

  return ok(
    {
      user: { id: created.id, role: created.role, fullName: created.fullName },
      redirect: dashboardPathFor(created.role),
    },
    201,
  );
}

export async function GET() {
  // Convenience endpoint: whether a session cookie name is configured (no secrets).
  return ok({ cookie: SESSION_COOKIE });
}
