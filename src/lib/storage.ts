import "server-only";
import crypto from "node:crypto";
import { mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getEnv } from "@/lib/env";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
]);

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
};

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  switch (mimeType) {
    case "image/jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "image/png":
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    case "image/webp":
      return (
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "image/avif": {
      const box = buf.subarray(4, 12).toString("ascii");
      return box === "ftypavif" || box === "ftypavis";
    }
    case "application/pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    default:
      return false;
  }
}

export function validateUploadFile(input: {
  mimeType: string;
  sizeBytes: number;
  buffer: Buffer;
}): { ok: true; extension: string } | { ok: false; error: string } {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.mimeType)) {
    return {
      ok: false,
      error:
        "Unsupported file type. Allowed types: JPEG, PNG, WebP, AVIF, and PDF.",
    };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: "File size must be between 1 byte and 5 MB.",
    };
  }
  if (!matchesMagicBytes(input.buffer, input.mimeType)) {
    return {
      ok: false,
      error: "File contents do not match the declared file type.",
    };
  }
  return {
    ok: true,
    extension: EXT_BY_MIME[input.mimeType] ?? "bin",
  };
}

function sanitizeBasename(name: string): string {
  const base = path.basename(name, path.extname(name));
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return clean || "asset";
}

export interface StoredMediaResult {
  url: string;
  provider: "local" | "supabase" | "cloudinary";
  storageKey: string;
}

export async function uploadFileToStorage(input: {
  filename: string;
  mimeType: string;
  buffer: Buffer;
  extension: string;
}): Promise<StoredMediaResult> {
  const env = getEnv();
  const stamp = Date.now();
  const rand = crypto.randomBytes(4).toString("hex");
  const safeBase = sanitizeBasename(input.filename);
  const objectName = `${stamp}-${rand}-${safeBase}.${input.extension}`;

  if (env.STORAGE_PROVIDER === "supabase") {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error(
        "Supabase Storage is selected but SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.",
      );
    }
    const bucket = env.SUPABASE_STORAGE_BUCKET || "portfolio-media";
    const baseUrl = env.SUPABASE_URL.replace(/\/$/, "");
    const endpoint = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectName}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": input.mimeType,
        "x-upsert": "false",
      },
      body: new Uint8Array(input.buffer),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      throw new Error(`Supabase Storage upload failed: ${detail}`);
    }

    return {
      provider: "supabase",
      storageKey: `${bucket}/${objectName}`,
      url: `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectName}`,
    };
  }

  if (env.STORAGE_PROVIDER === "cloudinary") {
    if (
      !env.CLOUDINARY_CLOUD_NAME ||
      !env.CLOUDINARY_API_KEY ||
      !env.CLOUDINARY_API_SECRET
    ) {
      throw new Error(
        "Cloudinary is selected but CLOUDINARY_* environment variables are incomplete.",
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "portfolio-media";
    const publicId = `${stamp}-${rand}-${safeBase}`;
    const signBase = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
    const signature = crypto
      .createHash("sha1")
      .update(signBase)
      .digest("hex");

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([new Uint8Array(input.buffer)], { type: input.mimeType }),
      `${publicId}.${input.extension}`,
    );
    formData.append("api_key", env.CLOUDINARY_API_KEY);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", folder);
    formData.append("public_id", publicId);
    formData.append("signature", signature);

    const resourceType = input.mimeType === "application/pdf" ? "raw" : "image";
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/${resourceType}/upload`;

    const res = await fetch(endpoint, { method: "POST", body: formData });
    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      throw new Error(`Cloudinary upload failed: ${detail}`);
    }

    const body = (await res.json()) as { secure_url: string; public_id: string };
    return {
      provider: "cloudinary",
      storageKey: `${resourceType}:${body.public_id}`,
      url: body.secure_url,
    };
  }

  if (process.env.VERCEL === "1") {
    throw new Error(
      "Local filesystem uploads are unavailable on Vercel serverless deployments. Set STORAGE_PROVIDER=supabase or cloudinary.",
    );
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  mkdirSync(uploadsDir, { recursive: true });
  const targetPath = path.join(uploadsDir, objectName);
  writeFileSync(targetPath, input.buffer);

  return {
    provider: "local",
    storageKey: objectName,
    url: `/uploads/${objectName}`,
  };
}

export async function deleteFileFromStorage(input: {
  provider: string;
  storageKey: string | null;
}): Promise<void> {
  if (!input.storageKey) return;
  const env = getEnv();

  if (input.provider === "supabase" && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    const [bucket, ...rest] = input.storageKey.split("/");
    const objectName = rest.join("/");
    if (!bucket || !objectName) return;
    const baseUrl = env.SUPABASE_URL.replace(/\/$/, "");
    await fetch(
      `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectName}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        },
      },
    ).catch(() => undefined);
    return;
  }

  if (
    input.provider === "cloudinary" &&
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET
  ) {
    const [resourceType, ...idParts] = input.storageKey.split(":");
    const publicId = idParts.join(":");
    if (!publicId) return;
    const timestamp = Math.floor(Date.now() / 1000);
    const signBase = `public_id=${publicId}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
    const signature = crypto.createHash("sha1").update(signBase).digest("hex");

    const formData = new FormData();
    formData.append("public_id", publicId);
    formData.append("api_key", env.CLOUDINARY_API_KEY);
    formData.append("timestamp", String(timestamp));
    formData.append("signature", signature);

    await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/${resourceType}/destroy`,
      { method: "POST", body: formData },
    ).catch(() => undefined);
    return;
  }

  if (input.provider === "local" && process.env.VERCEL !== "1") {
    const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
    const resolved = path.resolve(uploadsDir, path.basename(input.storageKey));
    if (resolved.startsWith(uploadsDir)) {
      try {
        unlinkSync(resolved);
      } catch {
        // Ignore missing local file
      }
    }
  }
}
