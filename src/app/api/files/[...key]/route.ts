import { readLocalFile } from "@/lib/storage";

export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params;
  const rel = (key ?? []).map((p) => decodeURIComponent(p)).join("/");
  if (!rel || rel.includes("..")) return new Response("Not found", { status: 404 });

  const file = await readLocalFile(rel);
  if (!file) return new Response("Not found", { status: 404 });

  const body = new Uint8Array(file.data);
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": file.mime,
      "Content-Length": String(body.byteLength),
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
