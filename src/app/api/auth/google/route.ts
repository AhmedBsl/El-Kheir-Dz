import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/api";
import { safeRedirectPath } from "@/lib/utils";
import {
  GOOGLE_NEXT_COOKIE,
  GOOGLE_STATE_COOKIE,
  GOOGLE_TYPE_COOKIE,
  googleAuthUrl,
  googleConfigured,
} from "@/lib/google";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const reqUrl = new URL(req.url);
  const from = reqUrl.searchParams.get("from") === "register" ? "register" : "login";
  const type = reqUrl.searchParams.get("type") === "PATIENT" ? "PATIENT" : "DONOR";
  const next = safeRedirectPath(reqUrl.searchParams.get("next"), "");
  const secure = appUrl().startsWith("https://");

  if (!googleConfigured()) {
    const url = new URL(from === "register" ? "/register" : "/login", appUrl());
    if (from === "register") url.searchParams.set("type", type);
    if (next) url.searchParams.set("next", next);
    url.searchParams.set("oauth", "unconfigured");
    return NextResponse.redirect(url);
  }

  const state = crypto.randomBytes(16).toString("hex");
  const expires = new Date(Date.now() + 10 * 60 * 1000);
  const cookieOpts = { httpOnly: true, sameSite: "lax" as const, secure, path: "/", expires };

  const res = NextResponse.redirect(googleAuthUrl(state));
  res.cookies.set(GOOGLE_STATE_COOKIE, state, cookieOpts);
  res.cookies.set(GOOGLE_NEXT_COOKIE, next, cookieOpts);
  res.cookies.set(GOOGLE_TYPE_COOKIE, type, cookieOpts);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
