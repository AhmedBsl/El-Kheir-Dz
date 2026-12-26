import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { cache } from "react";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import type { UserRole } from "@/lib/catalog";

export const SESSION_COOKIE = "ek_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  role: UserRole;
  fullName: string;
  email: string | null;
  phone: string | null;
  wilayaCode: number | null;
  organization: string | null;
  preferredLang: string;
  createdAt: Date;
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function isSecureCookie() {
  return (process.env.APP_URL ?? "").startsWith("https://");
}

export async function createSession(userId: string): Promise<string> {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ token, userId, expiresAt });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    expires: expiresAt,
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.token, token));
  }
  store.delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const db = await getDb();
    const rows = await db
      .select({
        id: users.id,
        role: users.role,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        wilayaCode: users.wilayaCode,
        organization: users.organization,
        preferredLang: users.preferredLang,
        createdAt: users.createdAt,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return { ...row, role: row.role as UserRole };
  } catch {
    return null;
  }
});

export function dashboardPathFor(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/dashboard/admin";
    case "PATIENT":
      return "/dashboard/patient";
    default:
      return "/dashboard/donor";
  }
}
