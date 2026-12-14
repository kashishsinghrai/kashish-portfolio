import "server-only";
import { cookies } from "next/headers";
import { verifySessionToken, type SessionTokenPayload } from "@/lib/auth";

export const SESSION_COOKIE_NAME = "ks_admin_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

/**
 * Reads and verifies the admin session cookie on the server.
 * Never exposed as a Server Action.
 */
export async function getVerifiedSession(): Promise<SessionTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Returns true if the request carries a valid, unexpired admin session.
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await getVerifiedSession();
  return session !== null;
}

/**
 * Throws if the current caller is not authenticated.
 */
export async function requireAuth(): Promise<SessionTokenPayload> {
  const session = await getVerifiedSession();
  if (!session) {
    throw new Error("Unauthorized access. Please sign in again.");
  }
  return session;
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
