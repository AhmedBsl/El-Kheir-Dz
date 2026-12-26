import { getCurrentUser } from "@/lib/auth";
import { fail, ok } from "@/lib/api";
import { isAllowedMime, MAX_UPLOAD_BYTES, saveBuffer } from "@/lib/storage";

const ALLOWED_FOLDERS = new Set(["cases", "avatars", "receipts", "updates", "recovery", "misc"]);

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHORIZED", 401);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("INVALID_BODY", 400);
  }

  const file = form.get("file");
  if (!(file instanceof File)) return fail("FILE_REQUIRED", 400);
  if (file.size === 0) return fail("EMPTY_FILE", 400);
  if (file.size > MAX_UPLOAD_BYTES) return fail("FILE_TOO_LARGE", 413);
  if (!isAllowedMime(file.type)) return fail("UNSUPPORTED_TYPE", 415);

  const folderRaw = String(form.get("folder") ?? "misc");
  const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : "misc";

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveBuffer(buffer, file.type, file.name || "file", folder);
    return ok({ file: saved }, 201);
  } catch (err) {
    const message = (err as Error).message;
    if (message === "UNSUPPORTED_TYPE") return fail("UNSUPPORTED_TYPE", 415);
    if (message === "FILE_TOO_LARGE") return fail("FILE_TOO_LARGE", 413);
    console.error("[uploads] failed:", err);
    return fail("UPLOAD_FAILED", 500);
  }
}
