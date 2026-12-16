import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getAuthSecret } from "@/lib/env";
import { hashPassword, verifyPassword } from "@/lib/password";
import { evaluatePasswordStrength } from "@/lib/password-strength";
import { recordAuditLog } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyTotpCode } from "@/lib/totp";
import { recordIdSchema } from "@/lib/validation";
import { ServiceError } from "@/lib/services/context";

export const MOBILE_ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
export const MOBILE_REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export interface MobileAccessTokenPayload {
  sub: string;
  email: string;
  role: string;
  sid: string;
  did: string;
  fid: string;
  jti: string;
  iat: number;
  exp: number;
}

export interface MobileAuthContext {
  userId: string;
  email: string;
  role: string;
  totpEnabled: boolean;
  sessionId: string;
  deviceId: string;
  deviceName: string;
  familyId: string;
  ipHash: string;
}

export interface MobileTokenPairResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  device: { id: string; name: string };
  user: { id: string; email: string; totpEnabled: boolean };
}

export const mobileLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  totpCode: z.string().trim().optional(),
  deviceName: z
    .string()
    .trim()
    .min(1, "Device name is required.")
    .max(100, "Device name must be 100 characters or fewer."),
  platform: z.string().trim().min(1).max(32).optional().default("android"),
});

export const mobileRefreshSchema = z.object({
  refreshToken: z.string().trim().min(1, "Refresh token is required."),
});

export const mobileChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z.string().min(1, "New password is required."),
});

export function hashMobileToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function generateRefreshToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

function base64urlEncode(input: string): string {
  return Buffer.from(input, "utf-8").toString("base64url");
}

function base64urlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf-8");
}

function signJwtFragment(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

export function signMobileAccessToken(input: {
  sub: string;
  email: string;
  role: string;
  sid: string;
  did: string;
  fid: string;
  expiresInSeconds?: number;
}): string {
  const secret = getAuthSecret();
  const now = Math.floor(Date.now() / 1000);
  const ttl = input.expiresInSeconds ?? MOBILE_ACCESS_TTL_SECONDS;

  const header = base64urlEncode(
    JSON.stringify({ alg: "HS256", typ: "mobile_access" }),
  );
  const payload: MobileAccessTokenPayload = {
    sub: input.sub,
    email: input.email,
    role: input.role,
    sid: input.sid,
    did: input.did,
    fid: input.fid,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + ttl,
  };
  const body = base64urlEncode(JSON.stringify(payload));
  const sig = signJwtFragment(`${header}.${body}`, secret);
  return `${header}.${body}.${sig}`;
}

export function verifyMobileAccessToken(
  token: string,
): MobileAccessTokenPayload | null {
  try {
    const secret = getAuthSecret();
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, encodedSig] = parts;
    if (!encodedHeader || !encodedPayload || !encodedSig) return null;

    const header = JSON.parse(base64urlDecode(encodedHeader)) as {
      alg?: unknown;
      typ?: unknown;
    };
    if (header.alg !== "HS256" || header.typ !== "mobile_access") return null;

    const expectedSig = signJwtFragment(`${encodedHeader}.${encodedPayload}`, secret);
    const expectedBuf = Buffer.from(expectedSig, "utf-8");
    const actualBuf = Buffer.from(encodedSig, "utf-8");
    if (
      expectedBuf.length !== actualBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      return null;
    }

    const payload = JSON.parse(
      base64urlDecode(encodedPayload),
    ) as Partial<MobileAccessTokenPayload>;
    const now = Math.floor(Date.now() / 1000);

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.sid !== "string" ||
      typeof payload.did !== "string" ||
      typeof payload.fid !== "string" ||
      typeof payload.exp !== "number" ||
      now >= payload.exp
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      sid: payload.sid,
      did: payload.did,
      fid: payload.fid,
      jti: typeof payload.jti === "string" ? payload.jti : "",
      iat: typeof payload.iat === "number" ? payload.iat : 0,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

export async function verifyMobileBearerRequest(
  req: Request,
  ipHash: string,
): Promise<MobileAuthContext | null> {
  const rawToken = extractBearerToken(req);
  if (!rawToken) return null;

  const payload = verifyMobileAccessToken(rawToken);
  if (!payload) return null;

  const tokenHash = hashMobileToken(rawToken);
  const dbSession = await prisma.mobileSession.findUnique({
    where: { id: payload.sid },
    include: {
      device: true,
      user: {
        select: { id: true, email: true, role: true, totpEnabled: true },
      },
    },
  });

  if (
    !dbSession ||
    dbSession.userId !== payload.sub ||
    dbSession.deviceId !== payload.did ||
    dbSession.familyId !== payload.fid ||
    dbSession.revokedAt !== null ||
    dbSession.rotatedAt !== null ||
    dbSession.expiresAt <= new Date() ||
    dbSession.accessTokenHash !== tokenHash ||
    dbSession.device.revokedAt !== null
  ) {
    return null;
  }

  // Throttle device presence writes so read bursts do not hammer Postgres.
  if (Date.now() - dbSession.device.lastSeenAt.getTime() > 60_000) {
    await prisma.mobileDevice
      .update({
        where: { id: dbSession.device.id },
        data: { lastSeenAt: new Date(), lastIpHash: ipHash },
      })
      .catch(() => undefined);
  }

  return {
    userId: dbSession.user.id,
    email: dbSession.user.email,
    role: dbSession.user.role,
    totpEnabled: dbSession.user.totpEnabled,
    sessionId: dbSession.id,
    deviceId: dbSession.device.id,
    deviceName: dbSession.device.name,
    familyId: dbSession.familyId,
    ipHash,
  };
}

export type MobileLoginResult =
  | { kind: "ok"; data: MobileTokenPairResponse }
  | { kind: "totp_required"; status: 200 | 401; error: string };

export async function loginMobileAdmin(
  rawInput: unknown,
  ipHash: string,
): Promise<MobileLoginResult> {
  const ipLimit = await checkRateLimit(`mobile_auth_ip:${ipHash}`, 10, 15 * 60);
  if (!ipLimit.allowed) {
    throw new ServiceError(
      `Too many login attempts. Retry in ${Math.ceil(ipLimit.retryAfterSeconds / 60)} minutes.`,
      429,
    );
  }

  const parsed = mobileLoginSchema.parse(rawInput);
  const email = parsed.email.toLowerCase();
  const acctHash = crypto.createHash("sha256").update(email).digest("hex").slice(0, 24);
  const acctLimit = await checkRateLimit(`mobile_auth_acct:${acctHash}`, 10, 15 * 60);
  if (!acctLimit.allowed) {
    throw new ServiceError(
      `Too many login attempts. Retry in ${Math.ceil(acctLimit.retryAfterSeconds / 60)} minutes.`,
      429,
    );
  }

  const user = await prisma.adminUser.findUnique({ where: { email } });
  if (!user) {
    throw new ServiceError("Invalid credentials.", 401);
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const waitMins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw new ServiceError(
      `Account temporarily locked due to failed logins. Retry in ${waitMins} minutes.`,
      423,
    );
  }

  const isValidPassword = await verifyPassword(user.passwordHash, parsed.password);
  if (!isValidPassword) {
    const nextAttempts = user.failedLoginAttempts + 1;
    const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
    await prisma.adminUser.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil: shouldLock
          ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
          : null,
      },
    });
    await recordAuditLog({
      actorId: user.id,
      action: shouldLock ? "MOBILE_LOGIN_LOCKED" : "MOBILE_LOGIN_FAILED",
      entityType: "AdminUser",
      entityId: user.id,
      summary: shouldLock
        ? `Account locked after ${MAX_FAILED_ATTEMPTS} failed mobile login attempts`
        : "Failed mobile login attempt",
      ipAddress: ipHash,
      metadata: { source: "mobile", deviceName: parsed.deviceName },
    });
    throw new ServiceError("Invalid credentials.", 401);
  }

  if (user.totpEnabled && user.totpSecret) {
    if (!parsed.totpCode) {
      return {
        kind: "totp_required",
        status: 200,
        error: "Two-factor code required.",
      };
    }
    const validTotp = verifyTotpCode(user.totpSecret, parsed.totpCode, true);
    if (!validTotp) {
      await recordAuditLog({
        actorId: user.id,
        action: "MOBILE_TOTP_FAILED",
        entityType: "AdminUser",
        entityId: user.id,
        summary: "Invalid TOTP code during mobile login",
        ipAddress: ipHash,
        metadata: { source: "mobile", deviceName: parsed.deviceName },
      });
      return {
        kind: "totp_required",
        status: 401,
        error: "Invalid 6-digit authentication code.",
      };
    }
  }

  if (user.failedLoginAttempts > 0 || user.lockedUntil !== null) {
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  }

  const now = new Date();
  let device = await prisma.mobileDevice.findFirst({
    where: {
      userId: user.id,
      name: parsed.deviceName,
      platform: parsed.platform,
      revokedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!device) {
    device = await prisma.mobileDevice.create({
      data: {
        userId: user.id,
        name: parsed.deviceName,
        platform: parsed.platform,
        lastIpHash: ipHash,
        lastSeenAt: now,
      },
    });
  } else {
    device = await prisma.mobileDevice.update({
      where: { id: device.id },
      data: { lastIpHash: ipHash, lastSeenAt: now },
    });
  }

  const sessionId = crypto.randomUUID();
  const familyId = crypto.randomUUID();
  const accessToken = signMobileAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    sid: sessionId,
    did: device.id,
    fid: familyId,
    expiresInSeconds: MOBILE_ACCESS_TTL_SECONDS,
  });
  const refreshToken = generateRefreshToken();

  await prisma.mobileSession.create({
    data: {
      id: sessionId,
      deviceId: device.id,
      userId: user.id,
      familyId,
      accessTokenHash: hashMobileToken(accessToken),
      refreshTokenHash: hashMobileToken(refreshToken),
      expiresAt: new Date(now.getTime() + MOBILE_REFRESH_TTL_SECONDS * 1000),
    },
  });

  await recordAuditLog({
    actorId: user.id,
    action: "MOBILE_LOGIN_SUCCESS",
    entityType: "MobileSession",
    entityId: sessionId,
    summary: `Mobile app signed in from "${device.name}"`,
    ipAddress: ipHash,
    metadata: { source: "mobile", deviceName: device.name, deviceId: device.id },
  });

  return {
    kind: "ok",
    data: {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: MOBILE_ACCESS_TTL_SECONDS,
      device: { id: device.id, name: device.name },
      user: {
        id: user.id,
        email: user.email,
        totpEnabled: user.totpEnabled,
      },
    },
  };
}

export async function rotateMobileRefreshToken(
  rawInput: unknown,
  ipHash: string,
): Promise<MobileTokenPairResponse> {
  const ipLimit = await checkRateLimit(`mobile_refresh_ip:${ipHash}`, 30, 15 * 60);
  if (!ipLimit.allowed) {
    throw new ServiceError("Too many refresh requests. Please retry later.", 429);
  }

  const parsed = mobileRefreshSchema.parse(rawInput);
  const presentedHash = hashMobileToken(parsed.refreshToken);

  const existing = await prisma.mobileSession.findUnique({
    where: { refreshTokenHash: presentedHash },
    include: {
      device: true,
      user: {
        select: { id: true, email: true, role: true, totpEnabled: true },
      },
    },
  });

  if (!existing) {
    throw new ServiceError("Invalid refresh token.", 401);
  }

  const now = new Date();

  if (
    existing.rotatedAt !== null ||
    existing.revokedAt !== null ||
    existing.device.revokedAt !== null
  ) {
    await prisma.mobileSession.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: now },
    });
    await recordAuditLog({
      actorId: existing.userId,
      action: "MOBILE_TOKEN_REUSE_DETECTED",
      entityType: "MobileSession",
      entityId: existing.id,
      summary: `Revoked token family after reuse detected on "${existing.device.name}"`,
      ipAddress: ipHash,
      metadata: {
        source: "mobile",
        deviceName: existing.device.name,
        familyId: existing.familyId,
      },
    });
    throw new ServiceError("Session expired or revoked. Please sign in again.", 401);
  }

  if (existing.expiresAt <= now) {
    await prisma.mobileSession.update({
      where: { id: existing.id },
      data: { revokedAt: now },
    });
    throw new ServiceError("Session expired or revoked. Please sign in again.", 401);
  }

  const nextSessionId = crypto.randomUUID();
  const nextAccessToken = signMobileAccessToken({
    sub: existing.user.id,
    email: existing.user.email,
    role: existing.user.role,
    sid: nextSessionId,
    did: existing.deviceId,
    fid: existing.familyId,
    expiresInSeconds: MOBILE_ACCESS_TTL_SECONDS,
  });
  const nextRefreshToken = generateRefreshToken();

  const rotated = await prisma.$transaction(async (tx) => {
    // Compare-and-swap prevents concurrent refresh calls from issuing duplicate tokens.
    const claim = await tx.mobileSession.updateMany({
      where: {
        id: existing.id,
        rotatedAt: null,
        revokedAt: null,
      },
      data: {
        rotatedAt: now,
        replacedBySessionId: nextSessionId,
      },
    });

    if (claim.count !== 1) {
      await tx.mobileSession.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      return false;
    }

    await tx.mobileSession.create({
      data: {
        id: nextSessionId,
        deviceId: existing.deviceId,
        userId: existing.userId,
        familyId: existing.familyId,
        accessTokenHash: hashMobileToken(nextAccessToken),
        refreshTokenHash: hashMobileToken(nextRefreshToken),
        expiresAt: new Date(now.getTime() + MOBILE_REFRESH_TTL_SECONDS * 1000),
      },
    });

    await tx.mobileDevice.update({
      where: { id: existing.deviceId },
      data: { lastSeenAt: now, lastIpHash: ipHash },
    });

    return true;
  });

  if (!rotated) {
    await recordAuditLog({
      actorId: existing.userId,
      action: "MOBILE_TOKEN_REUSE_DETECTED",
      entityType: "MobileSession",
      entityId: existing.id,
      summary: `Revoked token family after concurrent refresh on "${existing.device.name}"`,
      ipAddress: ipHash,
      metadata: {
        source: "mobile",
        deviceName: existing.device.name,
        familyId: existing.familyId,
      },
    });
    throw new ServiceError("Session expired or revoked. Please sign in again.", 401);
  }

  return {
    accessToken: nextAccessToken,
    refreshToken: nextRefreshToken,
    accessTokenExpiresIn: MOBILE_ACCESS_TTL_SECONDS,
    device: { id: existing.device.id, name: existing.device.name },
    user: {
      id: existing.user.id,
      email: existing.user.email,
      totpEnabled: existing.user.totpEnabled,
    },
  };
}

export async function logoutMobileSession(auth: MobileAuthContext): Promise<void> {
  await prisma.mobileSession.update({
    where: { id: auth.sessionId },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "MOBILE_LOGOUT",
    entityType: "MobileSession",
    entityId: auth.sessionId,
    summary: `Signed out mobile session on "${auth.deviceName}"`,
    ipAddress: auth.ipHash,
    metadata: { source: "mobile", deviceName: auth.deviceName },
  });
}

export async function listSessionsForMobile(auth: MobileAuthContext) {
  const now = new Date();
  const [mobileSessions, webSessions] = await Promise.all([
    prisma.mobileSession.findMany({
      where: {
        userId: auth.userId,
        revokedAt: null,
        rotatedAt: null,
        expiresAt: { gt: now },
        device: { revokedAt: null },
      },
      include: {
        device: {
          select: { id: true, name: true, platform: true, lastSeenAt: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.session.findMany({
      where: {
        userId: auth.userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { lastUsedAt: "desc" },
    }),
  ]);

  return {
    sessions: [
      ...mobileSessions.map((s) => ({
        id: s.id,
        type: "mobile" as const,
        deviceId: s.device.id,
        deviceName: s.device.name,
        platform: s.device.platform,
        isCurrent: s.id === auth.sessionId,
        lastActiveAt: s.device.lastSeenAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        createdAt: s.createdAt.toISOString(),
      })),
      ...webSessions.map((s) => ({
        id: s.id,
        type: "web" as const,
        deviceId: null,
        deviceName: s.userAgent ?? "Web browser",
        platform: "web",
        isCurrent: false,
        lastActiveAt: s.lastUsedAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        createdAt: s.createdAt.toISOString(),
      })),
    ],
  };
}

export async function revokeAnySessionById(
  targetId: string,
  auth: MobileAuthContext,
): Promise<{ success: true; revokedType: "mobile_session" | "mobile_device" | "web_session" }> {
  const cleanId = recordIdSchema.parse(targetId);
  const now = new Date();

  const mobileSession = await prisma.mobileSession.findFirst({
    where: { id: cleanId, userId: auth.userId },
    include: { device: { select: { name: true } } },
  });
  if (mobileSession) {
    await prisma.mobileSession.update({
      where: { id: mobileSession.id },
      data: { revokedAt: now },
    });
    await recordAuditLog({
      actorId: auth.userId,
      action: "REVOKE_SESSION",
      entityType: "MobileSession",
      entityId: mobileSession.id,
      summary: `Revoked mobile session (${mobileSession.device.name})`,
      ipAddress: auth.ipHash,
      metadata: { source: "mobile", deviceName: auth.deviceName },
    });
    return { success: true, revokedType: "mobile_session" };
  }

  const mobileDevice = await prisma.mobileDevice.findFirst({
    where: { id: cleanId, userId: auth.userId },
  });
  if (mobileDevice) {
    await prisma.$transaction([
      prisma.mobileDevice.update({
        where: { id: mobileDevice.id },
        data: { revokedAt: now },
      }),
      prisma.mobileSession.updateMany({
        where: { deviceId: mobileDevice.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
    await recordAuditLog({
      actorId: auth.userId,
      action: "REVOKE_MOBILE_DEVICE",
      entityType: "MobileDevice",
      entityId: mobileDevice.id,
      summary: `Revoked mobile device "${mobileDevice.name}"`,
      ipAddress: auth.ipHash,
      metadata: { source: "mobile", deviceName: auth.deviceName },
    });
    return { success: true, revokedType: "mobile_device" };
  }

  const webSession = await prisma.session.findFirst({
    where: { id: cleanId, userId: auth.userId },
  });
  if (webSession) {
    await prisma.session.update({
      where: { id: webSession.id },
      data: { revokedAt: now },
    });
    await recordAuditLog({
      actorId: auth.userId,
      action: "REVOKE_SESSION",
      entityType: "Session",
      entityId: webSession.id,
      summary: "Revoked web admin session from mobile",
      ipAddress: auth.ipHash,
      metadata: { source: "mobile", deviceName: auth.deviceName },
    });
    return { success: true, revokedType: "web_session" };
  }

  throw new ServiceError("Session not found.", 404);
}

export async function changePasswordFromMobile(
  rawInput: unknown,
  auth: MobileAuthContext,
): Promise<{
  success: true;
  revokedWebSessions: number;
  revokedMobileSessions: number;
}> {
  const [ipLimit, userLimit] = await Promise.all([
    checkRateLimit(`mobile_pw_ip:${auth.ipHash}`, 5, 15 * 60),
    checkRateLimit(`mobile_pw_user:${auth.userId}`, 5, 15 * 60),
  ]);
  if (!ipLimit.allowed || !userLimit.allowed) {
    throw new ServiceError(
      "Too many password change attempts. Please wait before trying again.",
      429,
    );
  }

  const parsed = mobileChangePasswordSchema.parse(rawInput);

  const user = await prisma.adminUser.findUnique({
    where: { id: auth.userId },
  });
  if (!user) {
    throw new ServiceError("Account not found.", 404);
  }

  const validCurrent = await verifyPassword(
    user.passwordHash,
    parsed.currentPassword,
  );
  if (!validCurrent) {
    throw new ServiceError("Current password is incorrect.", 401);
  }

  if (parsed.newPassword === parsed.currentPassword) {
    throw new ServiceError(
      "New password must differ from the current password.",
      400,
    );
  }

  const strength = evaluatePasswordStrength(parsed.newPassword, [
    user.email,
    "kashish",
    "navojit",
  ]);
  if (!strength.ok) {
    throw new ServiceError(
      strength.reason ?? "New password does not meet strength requirements.",
      400,
    );
  }

  const nextHash = await hashPassword(parsed.newPassword);
  const now = new Date();

  const { revokedWeb, revokedMobile } = await prisma.$transaction(async (tx) => {
    await tx.adminUser.update({
      where: { id: user.id },
      data: {
        passwordHash: nextHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    const webRes = await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    });

    const mobileRes = await tx.mobileSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        id: { not: auth.sessionId },
      },
      data: { revokedAt: now },
    });

    return {
      revokedWeb: webRes.count,
      revokedMobile: mobileRes.count,
    };
  });

  await recordAuditLog({
    actorId: user.id,
    action: "CHANGE_PASSWORD",
    entityType: "AdminUser",
    entityId: user.id,
    summary: `Updated admin password from "${auth.deviceName}" and revoked ${revokedWeb} web / ${revokedMobile} other mobile sessions`,
    ipAddress: auth.ipHash,
    metadata: {
      source: "mobile",
      deviceName: auth.deviceName,
      revokedWebSessions: revokedWeb,
      revokedMobileSessions: revokedMobile,
    },
  });

  return {
    success: true,
    revokedWebSessions: revokedWeb,
    revokedMobileSessions: revokedMobile,
  };
}
