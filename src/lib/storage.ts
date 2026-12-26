import crypto from "node:crypto";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export type StoredFile = {
  key: string;
  url: string;
  size: number;
  mime: string;
  name: string;
};

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
};

const EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

let cachedUploadDir: string | null = null;

export function uploadDir() {
  const explicit = process.env.UPLOAD_DIR?.trim();
  if (explicit) return explicit;
  if (cachedUploadDir) return cachedUploadDir;
  const local = path.join(process.cwd(), ".data", "uploads");
  try {
    fsSync.mkdirSync(local, { recursive: true });
    cachedUploadDir = local;
  } catch {
    // Read-only filesystem (serverless): fall back to the writable OS temp dir.
    cachedUploadDir = path.join(os.tmpdir(), "elkhair-uploads");
  }
  return cachedUploadDir;
}

function driver(): "local" | "cloudinary" {
  return process.env.STORAGE_DRIVER === "cloudinary" &&
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
    ? "cloudinary"
    : "local";
}

function safeFolder(folder: string) {
  return folder.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "misc";
}

function randomName() {
  return `${Date.now().toString(36)}-${crypto.randomBytes(8).toString("hex")}`;
}

export function isAllowedMime(mime: string) {
  return mime in MIME_EXT;
}

async function saveToCloudinary(buffer: Buffer, mime: string, folder: string): Promise<StoredFile> {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;
  const timestamp = Math.floor(Date.now() / 1000);
  const uploadFolder = `elkhair/${safeFolder(folder)}`;
  const signature = crypto
    .createHash("sha1")
    .update(`folder=${uploadFolder}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)], { type: mime }));
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", uploadFolder);
  form.append("signature", signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/auto/upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new Error(`Cloudinary upload failed (${res.status})`);
  const json = (await res.json()) as { public_id: string; secure_url: string };
  return {
    key: json.public_id,
    url: json.secure_url,
    size: buffer.length,
    mime,
    name: json.public_id,
  };
}

export async function saveBuffer(
  buffer: Buffer,
  mime: string,
  originalName = "file",
  folder = "misc",
): Promise<StoredFile> {
  if (!isAllowedMime(mime)) throw new Error("UNSUPPORTED_TYPE");
  if (buffer.length === 0) throw new Error("EMPTY_FILE");
  if (buffer.length > MAX_UPLOAD_BYTES) throw new Error("FILE_TOO_LARGE");

  const cleanFolder = safeFolder(folder);
  if (driver() === "cloudinary") {
    try {
      return await saveToCloudinary(buffer, mime, cleanFolder);
    } catch (err) {
      console.error("[storage] cloudinary failed, falling back to local:", err);
    }
  }

  const ext = MIME_EXT[mime] ?? "bin";
  const key = `${cleanFolder}/${randomName()}.${ext}`;
  const fullPath = path.join(uploadDir(), key);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return { key, url: `/api/files/${key}`, size: buffer.length, mime, name: originalName };
}

export async function readLocalFile(key: string): Promise<{ data: Buffer; mime: string } | null> {
  const root = path.resolve(/*turbopackIgnore: true*/ uploadDir());
  const target = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (!target.startsWith(root + path.sep) && target !== root) return null;
  try {
    const data = await fs.readFile(target);
    const ext = path.extname(target).slice(1).toLowerCase();
    return { data, mime: EXT_MIME[ext] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}

export async function deleteStoredFile(key: string | null | undefined): Promise<void> {
  if (!key) return;
  if (driver() === "cloudinary" && !key.includes("/") === false && process.env.CLOUDINARY_CLOUD_NAME && key.startsWith("elkhair/")) {
    // best-effort destroy; ignore failures
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const apiSecret = process.env.CLOUDINARY_API_SECRET!;
      const signature = crypto
        .createHash("sha1")
        .update(`public_id=${key}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");
      const form = new FormData();
      form.append("public_id", key);
      form.append("api_key", process.env.CLOUDINARY_API_KEY!);
      form.append("timestamp", String(timestamp));
      form.append("signature", signature);
      await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/destroy`, {
        method: "POST",
        body: form,
      });
    } catch {
      /* ignore */
    }
    return;
  }
  const root = path.resolve(/*turbopackIgnore: true*/ uploadDir());
  const target = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (!target.startsWith(root + path.sep)) return;
  try {
    await fs.unlink(target);
  } catch {
    /* ignore */
  }
}
