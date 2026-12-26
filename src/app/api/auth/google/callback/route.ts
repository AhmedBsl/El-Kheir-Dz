import crypto from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, dashboardPathFor, hashPassword } from "@/lib/auth";
import { appUrl } from "@/lib/api";
import {
  GOOGLE_NEXT_COOKIE,
  GOOGLE_STATE_COOKIE,
  GOOGLE_TYPE_COOKIE,
  exchangeGoogleCode,
  fetchGoogleProfile,
  googleConfigured,
} from "@/lib/google";
import type { UserRole } from "@/lib/catalog";
import { safeRedirectPath } from "@/lib/utils";

export const dynamic = "force-dynamic";

function sameState(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string }; message?: string } | null;
  return e?.code === "23505" || e?.cause?.code === "23505" || /unique|duplicate/i.test(String(e?.message ?? ""));
}

export async function GET(req: Request) {
  const store = await cookies();
  const params = new URL(req.url).searchParams;

  const next = safeRedirectPath(store.get(GOOGLE_NEXT_COOKIE)?.value, "");
  const wantedRole: UserRole = store.get(GOOGLE_TYPE_COOKIE)?.value === "PATIENT" ? "PATIENT" : "DONOR";
  const expectedState = store.get(GOOGLE_STATE_COOKIE)?.value ?? "";
  store.delete(GOOGLE_STATE_COOKIE);
  store.delete(GOOGLE_NEXT_COOKIE);
  store.delete(GOOGLE_TYPE_COOKIE);

  const backToLogin = (code: "unconfigured" | "denied" | "state" | "error") => {
    const url = new URL("/login", appUrl());
    url.searchParams.set("oauth", code);
    if (next) url.searchParams.set("next", next);
    const res = NextResponse.redirect(url);
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  if (!googleConfigured()) return backToLogin("unconfigured");
  if (params.get("error")) return backToLogin(params.get("error") === "access_denied" ? "denied" : "error");

  const code = params.get("code") ?? "";
  const state = params.get("state") ?? "";
  if (!code || !state || !expectedState || !sameState(state, expectedState)) return backToLogin("state");

  const accessToken = await exchangeGoogleCode(code);
  if (!accessToken) return backToLogin("error");

  const profile = await fetchGoogleProfile(accessToken);
  if (!profile || !profile.emailVerified) return backToLogin("error");

  const db = await getDb();
  let [user] = await db.select().from(users).where(eq(users.email, profile.email)).limit(1);

  if (!user) {
    const preferredLang = store.get("ek_lang")?.value === "fr" ? "fr" : "ar";
    // Random secret: Google accounts have no password, but the column is NOT NULL.
    const passwordHash = await hashPassword(crypto.randomBytes(32).toString("hex"));
    try {
      [user] = await db
        .insert(users)
        .values({
          role: wantedRole,
          fullName: profile.name || profile.email.split("@")[0],
          email: profile.email,
          passwordHash,
          preferredLang,
        })
        .returning();
    } catch (err) {
      if (isUniqueViolation(err)) {
        [user] = await db.select().from(users).where(eq(users.email, profile.email)).limit(1);
      } else {
        console.error("[google callback] user creation failed:", err);
        return backToLogin("error");
      }
    }
  }

  if (!user) return backToLogin("error");

  await createSession(user.id);
  const dest = next || dashboardPathFor(user.role as UserRole);
  const res = NextResponse.redirect(new URL(dest, appUrl()));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
