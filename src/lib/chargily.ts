import crypto from "node:crypto";

const CHARGILY_BASE = "https://pay.chargily.net/api/v2";

export type ChargilyCheckout = {
  id: string;
  checkoutUrl: string;
};

export function isChargilyConfigured(): boolean {
  return Boolean(process.env.CHARGILY_SECRET_KEY);
}

/**
 * Creates a Chargily Pay v2 checkout (CIB / Edahabia cards, DZD).
 * Docs: POST https://pay.chargily.net/api/v2/checkouts
 */
export async function createChargilyCheckout(input: {
  amount: number;
  successUrl: string;
  failureUrl: string;
  backUrl: string;
  description: string;
  locale?: "ar" | "fr" | "en";
  metadata?: Record<string, string>;
}): Promise<ChargilyCheckout> {
  const res = await fetch(`${CHARGILY_BASE}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CHARGILY_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: "dzd",
      success_url: input.successUrl,
      failure_url: input.failureUrl,
      back_url: input.backUrl,
      description: input.description,
      locale: input.locale ?? "ar",
      metadata: input.metadata ?? {},
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Chargily checkout failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { id: string; checkout_url: string };
  return { id: json.id, checkoutUrl: json.checkout_url };
}

/** Retrieves a Chargily checkout (used by the webhook sync to confirm status). */
export async function getChargilyCheckout(id: string): Promise<{ id: string; status: string; amount: number } | null> {
  if (!isChargilyConfigured()) return null;
  const res = await fetch(`${CHARGILY_BASE}/checkouts/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${process.env.CHARGILY_SECRET_KEY}` },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { id: string; status: string; amount: number };
  return json;
}

/**
 * Verifies the `signature` header of a Chargily webhook: hex HMAC-SHA256 of the
 * raw body using CHARGILY_WEBHOOK_SECRET.
 */
export function verifyChargilySignature(payload: string, signature: string | null): boolean {
  const secret = process.env.CHARGILY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
