import { isPushConfigured } from "@/lib/push";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({
    enabled: isPushConfigured(),
    publicKey: process.env.VAPID_PUBLIC_KEY ?? null,
  });
}
