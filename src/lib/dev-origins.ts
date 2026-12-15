/**
 * Parses comma-separated allowed dev origins for Next.js dev HMR/asset requests.
 * Always returns [] outside of development mode so it has zero effect in production.
 */
export function parseAllowedDevOrigins(
  raw: string | undefined,
  nodeEnv: string | undefined,
): string[] {
  if (nodeEnv !== "development" || !raw) {
    return [];
  }

  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed) {
      seen.add(trimmed);
    }
  }
  return Array.from(seen);
}
