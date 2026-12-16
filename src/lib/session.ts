import "server-only";
import crypto from "crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";
import {
  signSessionToken,
  verifySessionToken,
  type SessionTokenPayload,
} from "@/lib/auth";
import {
  clearCsrfCookie,
  createCsrfToken,
  setCsrfCookie,
  verifyServerActionCsrf,
} from "@/lib/csrf";

export const SESSION_COOKIE_NAME = "ks_admin_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createDatabaseSession(input: {
  userId: string;
  email: string;
  role: string;
  userAgent?: string | null;
  ipAddress?: string | null;
}): Promise<{ sessionId: string; csrfToken: string }> {
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  const token = signSessionToken({
    sub: input.userId,
    email: input.email,
    role: input.role,
    sid: sessionId,
    expiresInSeconds: SESSION_MAX_AGE_SECONDS,
  });

  if (hasDatabaseUrl()) {
    await prisma.session.create({
      data: {
        id: sessionId,
        userId: input.userId,
        tokenHash: hashToken(token),
        userAgent: input.userAgent?.slice(0, 300) ?? null,
        ipAddress: input.ipAddress?.slice(0, 64) ?? null,
        expiresAt,
      },
    });
  }

  const csrfToken = createCsrfToken(sessionId);
  await setSessionCookie(token);
  await setCsrfCookie(csrfToken);

  return { sessionId, csrfToken };
}

/**
 * Reads, cryptographically verifies, and checks server-side Session revocation/expiry.
 * Never exposed as a Server Action.
 */
export async function getVerifiedSession(): Promise<SessionTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  await io();
  const payload = verifySessionToken(token);
  if (!payload) return null;

  if (hasDatabaseUrl() && payload.sid) {
    try {
      const dbSession = await prisma.session.findUnique({
        where: { id: payload.sid },
      });
      if (
        !dbSession ||
        dbSession.revokedAt !== null ||
        dbSession.expiresAt <= new Date() ||
        dbSession.tokenHash !== hashToken(token)
      ) {
        return null;
      }

      // Sliding session rotation if untouched for over 1 hour
      const oneHourAgo = Date.now() - 60 * 60 * 1000;
      if (dbSession.lastUsedAt.getTime() < oneHourAgo) {
        await prisma.session
          .update({
            where: { id: dbSession.id },
            data: {
              lastUsedAt: new Date(),
              expiresAt: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000),
            },
          })
          .catch(() => undefined);
      }
    } catch {
      return null;
    }
  }

  return payload;
}

export async function isAuthenticated(): Promise<boolean> {
  const session = await getVerifiedSession();
  return session !== null;
}

export async function requireAuth(
  csrfToken?: string,
): Promise<SessionTokenPayload> {
  const session = await getVerifiedSession();
  if (!session) {
    throw new Error("Unauthorized access. Please sign in again.");
  }
  if (csrfToken !== undefined && session.sid) {
    const valid = await verifyServerActionCsrf(csrfToken, session.sid);
    if (!valid) {
      throw new Error("Invalid CSRF token. Please refresh and try again.");
    }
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
  await clearCsrfCookie();
}

export async function revokeCurrentSession(): Promise<void> {
  const session = await getVerifiedSession();
  if (session?.sid && hasDatabaseUrl()) {
    await prisma.session
      .update({
        where: { id: session.sid },
        data: { revokedAt: new Date() },
      })
      .catch(() => undefined);
  }
  await clearSessionCookie();
}

export async function revokeAllSessionsForUser(userId: string): Promise<void> {
  if (hasDatabaseUrl()) {
    const now = new Date();
    await Promise.all([
      prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
      prisma.mobileSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
      prisma.mobileDevice.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }
  await clearSessionCookie();
}
