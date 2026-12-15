"use client";

import { getClientCsrfToken } from "@/lib/client-csrf";

export const MAX_CLIENT_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface UploadedMediaAsset {
  id: string;
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  alt: string;
  provider: string;
  createdAt: string;
}

export function isPdfFile(file: File): boolean {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

/**
 * Normalizes files missing a browser MIME type (common on mobile PDF pickers)
 * while letting server magic-byte inspection enforce file safety.
 */
function normalizeUploadFile(file: File): File {
  if (!file.type && isPdfFile(file)) {
    return new File([file], file.name, { type: "application/pdf" });
  }
  return file;
}

export async function uploadMediaAsset(
  file: File,
  alt: string,
): Promise<UploadedMediaAsset> {
  const normalized = normalizeUploadFile(file);
  const fd = new FormData();
  fd.append("file", normalized);
  fd.append("alt", alt);

  const res = await fetch("/api/admin/media", {
    method: "POST",
    headers: {
      "x-csrf-token": getClientCsrfToken(),
    },
    body: fd,
  });

  const data = (await res.json().catch(() => ({}))) as {
    media?: UploadedMediaAsset;
    error?: string;
  };
  if (!res.ok || !data.media) {
    throw new Error(data.error ?? "Upload failed.");
  }

  return data.media;
}
