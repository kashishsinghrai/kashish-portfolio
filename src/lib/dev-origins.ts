function normalizeDevOriginHost(entry: string): string {
  const trimmed = entry.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).hostname.toLowerCase();
    } catch {
      return "";
    }
  }

  return trimmed.replace(/\/.*$/, "").replace(/:\d+$/, "").toLowerCase();
}

/**
 * Parses comma-separated allowed dev origins (and optional local dev interface
 * hostnames) for Next.js dev HMR/asset requests.
 * Always returns [] outside of development mode so it has zero effect in production.
 */
export function parseAllowedDevOrigins(
  raw: string | undefined,
  nodeEnv: string | undefined,
  autoHosts: string[] = [],
): string[] {
  if (nodeEnv !== "development") {
    return [];
  }

  const seen = new Set<string>();
  const addHost = (candidate: string) => {
    const normalized = normalizeDevOriginHost(candidate);
    if (normalized) {
      seen.add(normalized);
    }
  };

  for (const host of autoHosts) {
    addHost(host);
  }

  if (raw) {
    for (const part of raw.split(",")) {
      addHost(part);
    }
  }

  return Array.from(seen);
}
