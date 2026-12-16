import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { getAuthSecret, getSiteUrl } from "@/lib/env";

export const CSRF_COOKIE_NAME = "ks_csrf";

function signCsrfValue(sessionBinding: string, nonce: string): string {
  const sig = crypto
    .createHmac("sha256", `csrf:${getAuthSecret()}`)
    .update(`${sessionBinding}.${nonce}`)
    .digest("base64url");
  return `${nonce}.${sig}`;
}

export function createCsrfToken(sessionBinding: string): string {
  const nonce = crypto.randomBytes(16).toString("base64url");
  return signCsrfValue(sessionBinding, nonce);
}

export function verifyCsrfTokenValue(
  token: string | undefined | null,
  sessionBinding: string,
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig) return false;

  const expected = signCsrfValue(sessionBinding, nonce);
  const expectedSig = expected.split(".")[1] ?? "";
  const a = Buffer.from(expectedSig, "utf8");
  const b = Buffer.from(sig, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function setCsrfCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

export async function clearCsrfCookie(): Promise<void> {
  const store = await cookies();
  store.delete(CSRF_COOKIE_NAME);
}

/**
 * Verifies same-origin semantics on state-changing HTTP requests.
 */
export function assertSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin) {
    // Allow non-browser or same-site fetches lacking Origin only if Referer matches or in test mode
    const referer = req.headers.get("referer");
    if (!referer) return true;
    try {
      const refHost = new URL(referer).host;
      return Boolean(host && refHost === host);
    } catch {
      return false;
    }
  }

  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) return true;
    const configuredHost = new URL(getSiteUrl()).host;
    return originHost === configuredHost;
  } catch {
    return false;
  }
}

/**
 * Validates CSRF token passed from admin forms/actions against the session cookie.
 */
export async function verifyServerActionCsrf(
  csrfToken: string | undefined,
  sessionId: string,
): Promise<boolean> {
  const store = await cookies();
  const cookieToken = store.get(CSRF_COOKIE_NAME)?.value;
  if (!cookieToken || !csrfToken) return false;
  if (cookieToken !== csrfToken) return false;
  return verifyCsrfTokenValue(csrfToken, sessionId);
}
