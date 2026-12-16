import crypto from "node:crypto";
import * as OTPAuth from "otpauth";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";
import { resetEnvCacheForTests } from "@/lib/env";
import { signSessionToken } from "@/lib/auth";
import { encryptTotpSecret } from "@/lib/totp";

interface FakeUser {
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  totpSecret: string | null;
  totpEnabled: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
}

interface FakeDevice {
  id: string;
  userId: string;
  name: string;
  platform: string;
  lastIpHash: string | null;
  lastSeenAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface FakeMobileSession {
  id: string;
  deviceId: string;
  userId: string;
  familyId: string;
  accessTokenHash: string;
  refreshTokenHash: string;
  replacedBySessionId: string | null;
  expiresAt: Date;
  rotatedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

interface FakeWebSession {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  lastUsedAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface FakeAuditLog {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: Date;
}

const state = vi.hoisted(() => ({
  users: [] as FakeUser[],
  devices: [] as FakeDevice[],
  mobileSessions: [] as FakeMobileSession[],
  webSessions: [] as FakeWebSession[],
  auditLogs: [] as FakeAuditLog[],
  rateLimits: new Map<string, { count: number; windowStart: Date; expiresAt: Date }>(),
}));

const mockPrisma = vi.hoisted(() => {
  const api = {
    adminUser: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        return (
          state.users.find(
            (u) =>
              (where.id !== undefined && u.id === where.id) ||
              (where.email !== undefined && u.email === where.email),
          ) ?? null
        );
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<FakeUser>;
        }) => {
          const user = state.users.find((u) => u.id === where.id);
          if (!user) throw new Error("User not found");
          Object.assign(user, data);
          return user;
        },
      ),
    },
    mobileDevice: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: {
            id?: string;
            userId?: string;
            name?: string;
            platform?: string;
            revokedAt?: null;
          };
        }) => {
          return (
            state.devices.find(
              (d) =>
                (where.id === undefined || d.id === where.id) &&
                (where.userId === undefined || d.userId === where.userId) &&
                (where.name === undefined || d.name === where.name) &&
                (where.platform === undefined || d.platform === where.platform) &&
                (where.revokedAt === undefined || d.revokedAt === where.revokedAt),
            ) ?? null
          );
        },
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: Omit<FakeDevice, "id" | "createdAt">;
        }) => {
          const dev: FakeDevice = {
            id: crypto.randomUUID(),
            createdAt: new Date(),
            ...data,
            revokedAt: data.revokedAt ?? null,
          };
          state.devices.push(dev);
          return dev;
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<FakeDevice>;
        }) => {
          const dev = state.devices.find((d) => d.id === where.id);
          if (!dev) throw new Error("Device not found");
          Object.assign(dev, data);
          return dev;
        },
      ),
    },
    mobileSession: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { id?: string; refreshTokenHash?: string };
        }) => {
          const s = state.mobileSessions.find(
            (row) =>
              (where.id !== undefined && row.id === where.id) ||
              (where.refreshTokenHash !== undefined &&
                row.refreshTokenHash === where.refreshTokenHash),
          );
          if (!s) return null;
          const device = state.devices.find((d) => d.id === s.deviceId)!;
          const user = state.users.find((u) => u.id === s.userId)!;
          return { ...s, device, user };
        },
      ),
      findFirst: vi.fn(
        async ({ where }: { where: { id: string; userId: string } }) => {
          const s = state.mobileSessions.find(
            (row) => row.id === where.id && row.userId === where.userId,
          );
          if (!s) return null;
          const device = state.devices.find((d) => d.id === s.deviceId)!;
          return { ...s, device };
        },
      ),
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: {
            userId: string;
            revokedAt?: null;
            rotatedAt?: null;
            expiresAt?: { gt: Date };
            device?: { revokedAt: null };
          };
        }) => {
          return state.mobileSessions
            .filter((s) => {
              const dev = state.devices.find((d) => d.id === s.deviceId);
              if (!dev) return false;
              if (s.userId !== where.userId) return false;
              if (where.revokedAt === null && s.revokedAt !== null) return false;
              if (where.rotatedAt === null && s.rotatedAt !== null) return false;
              if (where.expiresAt?.gt && s.expiresAt <= where.expiresAt.gt)
                return false;
              if (where.device?.revokedAt === null && dev.revokedAt !== null)
                return false;
              return true;
            })
            .map((s) => ({
              ...s,
              device: state.devices.find((d) => d.id === s.deviceId)!,
            }));
        },
      ),
      create: vi.fn(async ({ data }: { data: Partial<FakeMobileSession> }) => {
        const row: FakeMobileSession = {
          id: data.id ?? crypto.randomUUID(),
          deviceId: data.deviceId!,
          userId: data.userId!,
          familyId: data.familyId!,
          accessTokenHash: data.accessTokenHash!,
          refreshTokenHash: data.refreshTokenHash!,
          replacedBySessionId: data.replacedBySessionId ?? null,
          expiresAt: data.expiresAt!,
          rotatedAt: data.rotatedAt ?? null,
          revokedAt: data.revokedAt ?? null,
          createdAt: new Date(),
        };
        state.mobileSessions.push(row);
        return row;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<FakeMobileSession>;
        }) => {
          const row = state.mobileSessions.find((s) => s.id === where.id);
          if (!row) throw new Error("Session not found");
          Object.assign(row, data);
          return row;
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: {
            id?: string | { not: string };
            userId?: string;
            deviceId?: string;
            familyId?: string;
            rotatedAt?: null;
            revokedAt?: null;
          };
          data: Partial<FakeMobileSession>;
        }) => {
          let count = 0;
          for (const row of state.mobileSessions) {
            const idMatches =
              where.id === undefined
                ? true
                : typeof where.id === "string"
                  ? row.id === where.id
                  : row.id !== where.id.not;
            if (!idMatches) continue;
            if (where.userId !== undefined && row.userId !== where.userId) continue;
            if (where.deviceId !== undefined && row.deviceId !== where.deviceId)
              continue;
            if (where.familyId !== undefined && row.familyId !== where.familyId)
              continue;
            if (where.rotatedAt === null && row.rotatedAt !== null) continue;
            if (where.revokedAt === null && row.revokedAt !== null) continue;
            Object.assign(row, data);
            count += 1;
          }
          return { count };
        },
      ),
    },
    session: {
      findMany: vi.fn(
        async ({
          where,
        }: {
          where: { userId: string; revokedAt: null; expiresAt: { gt: Date } };
        }) => {
          return state.webSessions.filter(
            (s) =>
              s.userId === where.userId &&
              s.revokedAt === null &&
              s.expiresAt > where.expiresAt.gt,
          );
        },
      ),
      findFirst: vi.fn(
        async ({ where }: { where: { id: string; userId: string } }) => {
          return (
            state.webSessions.find(
              (s) => s.id === where.id && s.userId === where.userId,
            ) ?? null
          );
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<FakeWebSession>;
        }) => {
          const row = state.webSessions.find((s) => s.id === where.id);
          if (!row) throw new Error("Web session not found");
          Object.assign(row, data);
          return row;
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { userId: string; revokedAt: null };
          data: Partial<FakeWebSession>;
        }) => {
          let count = 0;
          for (const row of state.webSessions) {
            if (row.userId === where.userId && row.revokedAt === null) {
              Object.assign(row, data);
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    auditLog: {
      create: vi.fn(
        async ({ data }: { data: Omit<FakeAuditLog, "id" | "createdAt"> }) => {
          const entry: FakeAuditLog = {
            id: crypto.randomUUID(),
            createdAt: new Date(),
            ...data,
          };
          state.auditLogs.push(entry);
          return entry;
        },
      ),
    },
    rateLimit: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
        const hit = state.rateLimits.get(where.key);
        return hit ? { key: where.key, ...hit } : null;
      }),
      upsert: vi.fn(
        async ({
          where,
          create,
        }: {
          where: { key: string };
          create: { count: number; windowStart: Date; expiresAt: Date };
        }) => {
          state.rateLimits.set(where.key, create);
          return { key: where.key, ...create };
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { key: string };
          data: { count: { increment: number } };
        }) => {
          const existing = state.rateLimits.get(where.key);
          if (existing) {
            existing.count += data.count.increment;
          }
          return existing;
        },
      ),
    },
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: typeof api) => Promise<unknown>)(api);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return arg;
    }),
  };
  return api;
});

vi.mock("@/lib/db", () => ({ prisma: mockPrisma }));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

import { POST as loginPost } from "@/app/api/mobile/v1/auth/login/route";
import { POST as refreshPost } from "@/app/api/mobile/v1/auth/refresh/route";
import { POST as logoutPost } from "@/app/api/mobile/v1/auth/logout/route";
import { GET as sessionsGet } from "@/app/api/mobile/v1/auth/sessions/route";
import { DELETE as sessionDelete } from "@/app/api/mobile/v1/auth/sessions/[id]/route";
import { POST as changePasswordPost } from "@/app/api/mobile/v1/auth/change-password/route";
import { GET as dashboardGet } from "@/app/api/mobile/v1/dashboard/route";

describe("Mobile API authentication, rotation, reuse detection & password change", () => {
  const originalEnv = { ...process.env };
  const initialPassword = "InitialStrong#Passphrase2026";
  let ipCounter = 1;

  function makeReq(
    url: string,
    init?: RequestInit & { token?: string; forwardedProto?: string },
  ): Request {
    const headers = new Headers(init?.headers);
    if (!headers.has("x-forwarded-for")) {
      ipCounter += 1;
      headers.set("x-forwarded-for", `203.0.113.${ipCounter}`);
    }
    if (init?.token) {
      headers.set("authorization", `Bearer ${init.token}`);
    }
    if (init?.forwardedProto) {
      headers.set("x-forwarded-proto", init.forwardedProto);
    }
    return new Request(url, { ...init, headers });
  }

  beforeEach(async () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      AUTH_SECRET: "0123456789abcdef0123456789abcdef",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/test",
      MOBILE_API_ENABLED: "true",
    };
    resetEnvCacheForTests();

    state.users = [
      {
        id: "owner-1",
        email: "kashishsingh.tech@gmail.com",
        passwordHash: await hashPassword(initialPassword),
        role: "OWNER",
        totpSecret: null,
        totpEnabled: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    ];
    state.devices = [];
    state.mobileSessions = [];
    state.webSessions = [
      {
        id: "web-sess-1",
        userId: "owner-1",
        tokenHash: "web-hash-1",
        userAgent: "Chrome Desktop",
        ipAddress: "ip-hash-web",
        expiresAt: new Date(Date.now() + 3600_000),
        lastUsedAt: new Date(),
        revokedAt: null,
        createdAt: new Date(),
      },
    ];
    state.auditLogs = [];
    state.rateLimits.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCacheForTests();
  });

  it("returns 404 on every endpoint when MOBILE_API_ENABLED is false or unset", async () => {
    process.env.MOBILE_API_ENABLED = "false";
    resetEnvCacheForTests();

    const loginRes = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Moto Edge",
        }),
      }),
    );
    expect(loginRes.status).toBe(404);

    const dashRes = await dashboardGet(
      makeReq("https://example.com/api/mobile/v1/dashboard", { method: "GET" }),
    );
    expect(dashRes.status).toBe(404);
  });

  it("enforces HTTPS in production (403 on plain HTTP, allowed via HTTPS)", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    resetEnvCacheForTests();

    const plainRes = await loginPost(
      makeReq("http://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Moto",
        }),
      }),
    );
    expect(plainRes.status).toBe(403);

    const proxiedHttp = await loginPost(
      makeReq("http://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        forwardedProto: "http",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Moto",
        }),
      }),
    );
    expect(proxiedHttp.status).toBe(403);

    const httpsRes = await loginPost(
      makeReq("http://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        forwardedProto: "https",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Moto",
        }),
      }),
    );
    expect(httpsRes.status).toBe(200);
  });

  it("supports TOTP 2FA verification, rejects web session JWTs, and hashes stored tokens", async () => {
    const totp = new OTPAuth.TOTP({
      issuer: "Kashish Singh Portfolio CMS",
      label: "kashishsingh.tech@gmail.com",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
    });
    state.users[0]!.totpSecret = encryptTotpSecret(totp.secret.base32);
    state.users[0]!.totpEnabled = true;

    const challengeRes = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Moto G85",
        }),
      }),
    );
    expect(challengeRes.status).toBe(200);
    const challengeBody = (await challengeRes.json()) as {
      requiresTotp?: boolean;
    };
    expect(challengeBody.requiresTotp).toBe(true);

    const badTotpRes = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          totpCode: "000000",
          deviceName: "Moto G85",
        }),
      }),
    );
    expect(badTotpRes.status).toBe(401);

    const okRes = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          totpCode: totp.generate(),
          deviceName: "Moto G85",
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    const tokens = (await okRes.json()) as {
      accessToken: string;
      refreshToken: string;
      accessTokenExpiresIn: number;
      device: { id: string; name: string };
    };
    expect(tokens.accessTokenExpiresIn).toBe(900);
    expect(tokens.device.name).toBe("Moto G85");

    // Tokens in DB are SHA-256 hashed, never plaintext.
    expect(state.mobileSessions).toHaveLength(1);
    expect(state.mobileSessions[0]!.accessTokenHash).not.toBe(tokens.accessToken);
    expect(state.mobileSessions[0]!.refreshTokenHash).not.toBe(
      tokens.refreshToken,
    );

    // Web session JWT must be rejected as mobile Bearer token.
    const webJwt = signSessionToken({
      sub: "owner-1",
      email: "kashishsingh.tech@gmail.com",
      sid: "web-sess-1",
    });
    const wrongTypeRes = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: webJwt,
      }),
    );
    expect(wrongTypeRes.status).toBe(401);
  });

  it("rotates refresh tokens cleanly and revokes whole family on refresh reuse", async () => {
    const loginRes = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Pixel 9",
        }),
      }),
    );
    const first = (await loginRes.json()) as {
      accessToken: string;
      refreshToken: string;
    };

    const refreshRes = await refreshPost(
      makeReq("https://example.com/api/mobile/v1/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refreshToken: first.refreshToken }),
      }),
    );
    expect(refreshRes.status).toBe(200);
    const second = (await refreshRes.json()) as {
      accessToken: string;
      refreshToken: string;
    };
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(state.mobileSessions).toHaveLength(2);
    expect(state.mobileSessions[0]!.rotatedAt).not.toBeNull();

    // First access token is invalidated once rotated; second works.
    const staleAccessRes = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: first.accessToken,
      }),
    );
    expect(staleAccessRes.status).toBe(401);

    const activeAccessRes = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: second.accessToken,
      }),
    );
    expect(activeAccessRes.status).toBe(200);

    // Replay attack with first refresh token revokes the entire token family.
    const reuseRes = await refreshPost(
      makeReq("https://example.com/api/mobile/v1/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refreshToken: first.refreshToken }),
      }),
    );
    expect(reuseRes.status).toBe(401);
    expect(state.mobileSessions.every((s) => s.revokedAt !== null)).toBe(true);
    expect(
      state.auditLogs.some((l) => l.action === "MOBILE_TOKEN_REUSE_DETECTED"),
    ).toBe(true);

    const compromisedAccessRes = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: second.accessToken,
      }),
    );
    expect(compromisedAccessRes.status).toBe(401);
  });

  it("changes password with zxcvbn-ts check, revokes all web & other mobile sessions, and logs mobile source", async () => {
    const loginA = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Phone Primary",
        }),
      }),
    );
    const tokensA = (await loginA.json()) as { accessToken: string };

    const loginB = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Tablet Backup",
        }),
      }),
    );
    const tokensB = (await loginB.json()) as { accessToken: string };

    // Wrong current password rejected
    const wrongCur = await changePasswordPost(
      makeReq("https://example.com/api/mobile/v1/auth/change-password", {
        method: "POST",
        token: tokensA.accessToken,
        body: JSON.stringify({
          currentPassword: "WrongPassword#1234",
          newPassword: "Velvet!Rocket!72!Mango!Cloud",
        }),
      }),
    );
    expect(wrongCur.status).toBe(401);

    // Weak / common password rejected even when >= 14 chars
    const weakNew = await changePasswordPost(
      makeReq("https://example.com/api/mobile/v1/auth/change-password", {
        method: "POST",
        token: tokensA.accessToken,
        body: JSON.stringify({
          currentPassword: initialPassword,
          newPassword: "password1234567890",
        }),
      }),
    );
    expect(weakNew.status).toBe(400);

    // Strong passphrase succeeds and revokes web + Tablet Backup
    const nextPassword = "Cactus!Harbor!94!Quartz!Orbit";
    const okChange = await changePasswordPost(
      makeReq("https://example.com/api/mobile/v1/auth/change-password", {
        method: "POST",
        token: tokensA.accessToken,
        body: JSON.stringify({
          currentPassword: initialPassword,
          newPassword: nextPassword,
        }),
      }),
    );
    expect(okChange.status).toBe(200);
    const okPayload = (await okChange.json()) as {
      success: boolean;
      revokedWebSessions: number;
      revokedMobileSessions: number;
    };
    expect(okPayload).toEqual({
      success: true,
      revokedWebSessions: 1,
      revokedMobileSessions: 1,
    });

    expect(
      await verifyPassword(state.users[0]!.passwordHash, nextPassword),
    ).toBe(true);
    expect(state.webSessions[0]!.revokedAt).not.toBeNull();

    // Phone Primary stays valid, Tablet Backup is revoked
    const stillValidA = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: tokensA.accessToken,
      }),
    );
    expect(stillValidA.status).toBe(200);

    const revokedB = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: tokensB.accessToken,
      }),
    );
    expect(revokedB.status).toBe(401);

    const pwAudit = state.auditLogs.find((l) => l.action === "CHANGE_PASSWORD");
    expect(pwAudit?.metadata?.source).toBe("mobile");
    expect(pwAudit?.metadata?.deviceName).toBe("Phone Primary");
  });

  it("supports session listing, revocation, logout, and lockout after repeated failures", async () => {
    const loginRes = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Moto G85",
        }),
      }),
    );
    const { accessToken } = (await loginRes.json()) as { accessToken: string };

    const listRes = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: accessToken,
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      sessions: Array<{ id: string; type: string; isCurrent: boolean }>;
    };
    expect(listBody.sessions).toHaveLength(2);
    expect(
      listBody.sessions.some((s) => s.id === "web-sess-1" && s.type === "web"),
    ).toBe(true);

    const revokeWebRes = await sessionDelete(
      makeReq("https://example.com/api/mobile/v1/auth/sessions/web-sess-1", {
        method: "DELETE",
        token: accessToken,
      }),
      { params: Promise.resolve({ id: "web-sess-1" }) },
    );
    expect(revokeWebRes.status).toBe(200);
    expect(state.webSessions[0]!.revokedAt).not.toBeNull();

    const logoutRes = await logoutPost(
      makeReq("https://example.com/api/mobile/v1/auth/logout", {
        method: "POST",
        token: accessToken,
      }),
    );
    expect(logoutRes.status).toBe(200);

    const afterLogout = await sessionsGet(
      makeReq("https://example.com/api/mobile/v1/auth/sessions", {
        method: "GET",
        token: accessToken,
      }),
    );
    expect(afterLogout.status).toBe(401);

    // 5 failed logins lock account (423)
    for (let i = 0; i < 5; i += 1) {
      const failRes = await loginPost(
        makeReq("https://example.com/api/mobile/v1/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: "kashishsingh.tech@gmail.com",
            password: "WrongPassword#1234",
            deviceName: "Attacker",
          }),
        }),
      );
      expect(failRes.status).toBe(401);
    }

    const lockedRes = await loginPost(
      makeReq("https://example.com/api/mobile/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          password: initialPassword,
          deviceName: "Moto G85",
        }),
      }),
    );
    expect(lockedRes.status).toBe(423);
  });
});
