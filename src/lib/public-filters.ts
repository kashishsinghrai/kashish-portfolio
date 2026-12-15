import type { SnapshotProject } from "@/lib/seed-data";

export const LEGACY_PLACEHOLDER_RESUME = "/Kashish_Singh_Resume.pdf";

export function hasPlaceholderTodo(value: string | null | undefined): boolean {
  return Boolean(value && /\bTODO\b/i.test(value));
}

export function sanitizeOptionalText(
  value: string | null | undefined,
): string | null {
  if (!value || hasPlaceholderTodo(value)) return null;
  return value;
}

export function isValidUploadedResumeUrl(
  url: string | null | undefined,
): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === LEGACY_PLACEHOLDER_RESUME) return false;
  return trimmed.startsWith("/uploads/") || /^https?:\/\//i.test(trimmed);
}

export function sanitizeProjectForPublic(
  p: SnapshotProject,
): SnapshotProject | null {
  if (
    p.status !== "PUBLISHED" ||
    hasPlaceholderTodo(p.title) ||
    hasPlaceholderTodo(p.summary) ||
    hasPlaceholderTodo(p.longDescription)
  ) {
    return null;
  }

  return {
    ...p,
    role: sanitizeOptionalText(p.role),
    problem: sanitizeOptionalText(p.problem),
    approach: sanitizeOptionalText(p.approach),
    challenges: sanitizeOptionalText(p.challenges),
    results: sanitizeOptionalText(p.results),
  };
}
