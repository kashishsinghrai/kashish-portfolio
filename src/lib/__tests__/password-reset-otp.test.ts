import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCacheForTests } from "@/lib/env";
import { hashPassword, verifyPassword } from "@/lib/password";
import { hashMobileToken, signMobileAccessToken } from "@/lib/mobile-auth";

interface FakeUser {
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  totpEnabled: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
}

interface FakeOtp {
  id: string;
  userId: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  ipHash: string | null;
  createdAt: Date;
}

interface FakeSession {
  id: string;
  userId: string;
  revokedAt: Date | null;
}

interface FakeMobileSession {
  id: string;
  deviceId: string;
  userId: string;
  familyId: string;
  accessTokenHash: string;
  refreshTokenHash: string;
  expiresAt: Date;
  rotatedAt: Date | null;
  revokedAt: Date | null;
  device: { id: string; userId: string; name: string; platform: string; lastSeenAt: Date; revokedAt: Date | null };
  user: FakeUser;
}

const mailMock = vi.hoisted(() => ({
  sendResult: { ok: true as const, id: "email-1" } as
    | { ok: true; id?: string }
    | { ok: false; error: string },
  sentEmails: [] as Array<{ to: string; subject: string; text: string }>,
}));

const storageMocks = vi.hoisted(() => ({
  uploadFileToStorage: vi.fn(async () => ({
    url: "https://res.cloudinary.com/demo/image/upload/v1/portfolio-media/shot.png",
    provider: "cloudinary" as const,
    storageKey: "image:portfolio-media/shot",
  })),
  deleteFileFromStorage: vi.fn(async () => undefined),
}));

const state = vi.hoisted(() => ({
  users: [] as FakeUser[],
  otps: [] as FakeOtp[],
  webSessions: [] as FakeSession[],
  mobileSessions: [] as FakeMobileSession[],
  media: [] as Array<Record<string, unknown>>,
  auditLogs: [] as Array<Record<string, unknown>>,
  rateLimits: new Map<string, { count: number; windowStart: Date; expiresAt: Date }>(),
}));

const mockPrisma = vi.hoisted(() => {
  const matchesWhere = <T extends Record<string, unknown>>(
    row: T,
    where: Record<string, unknown>,
  ): boolean => {
    for (const [k, cond] of Object.entries(where)) {
      if (k === "OR" && Array.isArray(cond)) {
        if (!cond.some((sub) => matchesWhere(row, sub as Record<string, unknown>))) {
          return false;
        }
        continue;
      }
      const val = row[k];
      if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
        const ops = cond as Record<string, unknown>;
        if ("gt" in ops && (!(val instanceof Date) || !(val.getTime() > (ops.gt as Date).getTime()))) {
          return false;
        }
        if ("lt" in ops) {
          if (typeof val === "number" && !(val < (ops.lt as number))) return false;
          if (val instanceof Date && !(val.getTime() < (ops.lt as Date).getTime())) return false;
          if (typeof val !== "number" && !(val instanceof Date)) return false;
        }
        if ("not" in ops && val === ops.not) return false;
        continue;
      }
      if (val !== cond) return false;
    }
    return true;
  };

  const api = {
    adminUser: {
      findFirst: vi.fn(async () => state.users[0] ?? null),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        return (
          state.users.find(
            (u) =>
              (where.id !== undefined && u.id === where.id) ||
              (where.email !== undefined && u.email === where.email),
          ) ?? null
        );
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<FakeUser> }) => {
        const user = state.users.find((u) => u.id === where.id);
        if (!user) throw new Error("User not found");
        Object.assign(user, data);
        return user;
      }),
    },
    passwordResetOtp: {
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        const matched = state.otps
          .filter((o) => matchesWhere(o as unknown as Record<string, unknown>, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return matched[0] ?? null;
      }),
      create: vi.fn(async ({ data }: { data: Omit<FakeOtp, "createdAt" | "usedAt"> & { usedAt?: Date | null } }) => {
        const row: FakeOtp = {
          ...data,
          usedAt: data.usedAt ?? null,
          createdAt: new Date(),
        };
        state.otps.push(row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<FakeOtp> }) => {
        const row = state.otps.find((o) => o.id === where.id);
        if (!row) throw new Error("OTP not found");
        Object.assign(row, data);
        return row;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Partial<FakeOtp> }) => {
        let count = 0;
        for (const row of state.otps) {
          if (matchesWhere(row as unknown as Record<string, unknown>, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      }),
      deleteMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        const before = state.otps.length;
        state.otps = state.otps.filter(
          (row) => !matchesWhere(row as unknown as Record<string, unknown>, where),
        );
        return { count: before - state.otps.length };
      }),
    },
    session: {
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: { revokedAt: Date } }) => {
        let count = 0;
        for (const s of state.webSessions) {
          if (matchesWhere(s as unknown as Record<string, unknown>, where)) {
            s.revokedAt = data.revokedAt;
            count += 1;
          }
        }
        return { count };
      }),
    },
    mobileDevice: {
      update: vi.fn(async () => ({})),
    },
    mobileSession: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string } }) => {
        return state.mobileSessions.find((s) => s.id === where.id) ?? null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: { revokedAt: Date } }) => {
        let count = 0;
        for (const s of state.mobileSessions) {
          if (matchesWhere(s as unknown as Record<string, unknown>, where)) {
            s.revokedAt = data.revokedAt;
            count += 1;
          }
        }
        return { count };
      }),
    },
    setting: {
      findUnique: vi.fn(async () => null),
    },
    project: {
      findMany: vi.fn(async () => []),
    },
    projectImage: {
      findMany: vi.fn(async () => []),
    },
    post: {
      findMany: vi.fn(async () => []),
    },
    media: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          ...data,
        };
        state.media.push(row);
        return row;
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
        state.auditLogs.push(row);
        return row;
      }),
    },
    rateLimit: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
        const item = state.rateLimits.get(where.key);
        return item ? { id: where.key, key: where.key, ...item } : null;
      }),
      upsert: vi.fn(async ({ where, create }: { where: { key: string }; create: { count: number; windowStart: Date; expiresAt: Date } }) => {
        const entry = { count: create.count, windowStart: create.windowStart, expiresAt: create.expiresAt };
        state.rateLimits.set(where.key, entry);
        return { id: where.key, key: where.key, ...entry };
      }),
      update: vi.fn(async ({ where, data }: { where: { key: string }; data: { count: { increment: number } } }) => {
        const existing = state.rateLimits.get(where.key);
        if (!existing) throw new Error("RateLimit not found");
        existing.count += data.count.increment;
        return { id: where.key, key: where.key, ...existing };
      }),
    },
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: typeof api) => Promise<unknown>)(api);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
  };
  return api;
});

vi.mock("@/lib/db", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/storage", () => ({
  uploadFileToStorage: storageMocks.uploadFileToStorage,
  deleteFileFromStorage: storageMocks.deleteFileFromStorage,
  validateUploadFile: vi.fn((input: { mimeType: string; sizeBytes: number; buffer: Buffer }) => {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "application/pdf"]);
    if (!allowed.has(input.mimeType)) {
      return { ok: false, error: "Unsupported file type." };
    }
    if (input.mimeType === "image/png" && (input.buffer[0] !== 0x89 || input.buffer[1] !== 0x50)) {
      return { ok: false, error: "File contents do not match the declared file type." };
    }
    return { ok: true, extension: "png" };
  }),
}));
vi.mock("@/lib/mailer", () => ({
  isEmailDeliveryConfigured: () => Boolean(process.env.RESEND_API_KEY?.trim()),
  sendTransactionalEmail: vi.fn(async (input: { to: string; subject: string; text: string }) => {
    if (!mailMock.sendResult.ok) return mailMock.sendResult;
    mailMock.sentEmails.push(input);
    return mailMock.sendResult;
  }),
}));

import { POST as mobileForgotV1 } from "@/app/api/mobile/v1/auth/forgot-password/route";
import { POST as mobileResetV1 } from "@/app/api/mobile/v1/auth/reset-password/route";
import { POST as mobileForgot } from "@/app/api/mobile/auth/forgot-password/route";
import { POST as mobileReset } from "@/app/api/mobile/auth/reset-password/route";
import { POST as webForgot } from "@/app/api/auth/forgot-password/route";
import { POST as webReset } from "@/app/api/auth/reset-password/route";
import { POST as mobileMediaUpload } from "@/app/api/mobile/media/upload/route";

function extractOtp(emailText: string): string {
  const match = /\b(\d{6})\b/.exec(emailText);
  if (!match?.[1]) throw new Error("OTP not found in email body");
  return match[1];
}

describe("Password reset email OTP & mobile media upload", () => {
  const originalEnv = { ...process.env };
  const initialPassword = "OldStrongPassword#2026";
  let validAccessToken = "";

  beforeEach(async () => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/test",
      AUTH_SECRET: "a-very-strong-test-secret-minimum-32-chars",
      NEXT_PUBLIC_SITE_URL: "https://kashishsinghrai.vercel.app",
      RESEND_API_KEY: "re_test_key",
      MOBILE_API_ENABLED: "true",
    };
    resetEnvCacheForTests();

    mailMock.sendResult = { ok: true, id: "email-1" };
    mailMock.sentEmails = [];

    const user: FakeUser = {
      id: "admin-1",
      email: "kashishsingh.tech@gmail.com",
      passwordHash: await hashPassword(initialPassword),
      role: "OWNER",
      totpEnabled: false,
      failedLoginAttempts: 5,
      lockedUntil: new Date(Date.now() + 10 * 60 * 1000),
    };
    state.users = [user];
    state.otps = [];
    state.webSessions = [{ id: "web-1", userId: user.id, revokedAt: null }];
    state.media = [];
    state.auditLogs = [];
    state.rateLimits.clear();

    validAccessToken = signMobileAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      sid: "mob-sess-1",
      did: "dev-1",
      fid: "fam-1",
    });

    state.mobileSessions = [
      {
        id: "mob-sess-1",
        deviceId: "dev-1",
        userId: user.id,
        familyId: "fam-1",
        accessTokenHash: hashMobileToken(validAccessToken),
        refreshTokenHash: hashMobileToken("refresh-1"),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        rotatedAt: null,
        revokedAt: null,
        device: {
          id: "dev-1",
          userId: user.id,
          name: "Moto G85",
          platform: "android",
          lastSeenAt: new Date(),
          revokedAt: null,
        },
        user,
      },
    ];
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCacheForTests();
  });

  it("gates mobile reset and upload endpoints behind MOBILE_API_ENABLED while keeping web reset available", async () => {
    process.env.MOBILE_API_ENABLED = "false";
    resetEnvCacheForTests();

    const mForgot = await mobileForgot(
      new Request("https://example.com/api/mobile/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "1.1.1.1" },
        body: JSON.stringify({ email: "kashishsingh.tech@gmail.com" }),
      }),
    );
    expect(mForgot.status).toBe(404);

    const mReset = await mobileReset(
      new Request("https://example.com/api/mobile/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "1.1.1.1" },
        body: JSON.stringify({ email: "kashishsingh.tech@gmail.com", otp: "123456", newPassword: "Cactus!Harbor!94!Quartz!Orbit" }),
      }),
    );
    expect(mReset.status).toBe(404);

    const mUpload = await mobileMediaUpload(
      new Request("https://example.com/api/mobile/media/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${validAccessToken}` },
      }),
    );
    expect(mUpload.status).toBe(404);

    // Web reset route still works cleanly with same-origin when MOBILE_API_ENABLED=false
    const wForgot = await webForgot(
      new Request("https://kashishsinghrai.vercel.app/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://kashishsinghrai.vercel.app",
          host: "kashishsinghrai.vercel.app",
          "x-forwarded-for": "1.1.1.2",
        },
        body: JSON.stringify({ email: "kashishsingh.tech@gmail.com" }),
      }),
    );
    expect(wForgot.status).toBe(200);
    expect(mailMock.sentEmails).toHaveLength(1);

    // Cross-origin web reset request is blocked with 403
    const badOrigin = await webReset(
      new Request("https://kashishsinghrai.vercel.app/api/auth/reset-password", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil.example.com",
          host: "kashishsinghrai.vercel.app",
        },
        body: JSON.stringify({}),
      }),
    );
    expect(badOrigin.status).toBe(403);
  });

  it("prevents user enumeration and hashes OTPs with single-use replacement and full session revocation", async () => {
    const unknownRes = await mobileForgot(
      new Request("https://example.com/api/mobile/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "2.2.2.1" },
        body: JSON.stringify({ email: "someone.else@example.com" }),
      }),
    );
    expect(unknownRes.status).toBe(200);
    expect(mailMock.sentEmails).toHaveLength(0);
    expect(state.otps).toHaveLength(0);

    const req1 = await mobileForgotV1(
      new Request("https://example.com/api/mobile/v1/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "2.2.2.2" },
        body: JSON.stringify({ email: "KashishSingh.Tech@gmail.com" }),
      }),
    );
    expect(req1.status).toBe(200);
    expect(mailMock.sentEmails).toHaveLength(1);
    expect(state.otps).toHaveLength(1);

    const firstOtp = extractOtp(mailMock.sentEmails[0]!.text);
    // Plaintext OTP must never be stored directly in database
    expect(state.otps[0]!.otpHash).not.toBe(firstOtp);
    expect(state.otps[0]!.otpHash).toHaveLength(64);

    // Issuing a second OTP invalidates the first one
    const req2 = await mobileForgot(
      new Request("https://example.com/api/mobile/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "2.2.2.2" },
        body: JSON.stringify({ email: "kashishsingh.tech@gmail.com" }),
      }),
    );
    expect(req2.status).toBe(200);
    const secondOtp = extractOtp(mailMock.sentEmails[1]!.text);

    // Weak password is rejected without consuming valid OTP
    const weakRes = await mobileReset(
      new Request("https://example.com/api/mobile/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "2.2.2.2" },
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          otp: secondOtp,
          newPassword: "short",
        }),
      }),
    );
    expect(weakRes.status).toBe(400);

    // Old OTP is rejected because second OTP replaced it
    const oldOtpRes = await mobileResetV1(
      new Request("https://example.com/api/mobile/v1/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "2.2.2.2" },
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          otp: firstOtp === secondOtp ? "999999" : firstOtp,
          newPassword: "Cactus!Harbor!94!Quartz!Orbit",
        }),
      }),
    );
    expect(oldOtpRes.status).toBe(400);

    // Valid OTP resets password, clears OTP rows, unlocks user, and revokes all web & mobile sessions
    const nextPassword = "Cactus!Harbor!94!Quartz!Orbit";
    const okRes = await mobileReset(
      new Request("https://example.com/api/mobile/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "2.2.2.2" },
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          otp: secondOtp,
          newPassword: nextPassword,
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as {
      success: boolean;
      revokedWebSessions: number;
      revokedMobileSessions: number;
    };
    expect(body.success).toBe(true);
    expect(body.revokedWebSessions).toBe(1);
    expect(body.revokedMobileSessions).toBe(1);
    expect(await verifyPassword(state.users[0]!.passwordHash, nextPassword)).toBe(true);
    expect(state.users[0]!.lockedUntil).toBeNull();
    expect(state.users[0]!.failedLoginAttempts).toBe(0);
    expect(state.webSessions[0]!.revokedAt).not.toBeNull();
    expect(state.mobileSessions[0]!.revokedAt).not.toBeNull();
    expect(state.otps).toHaveLength(0);

    // Replaying used OTP fails
    const replayRes = await webReset(
      new Request("https://kashishsinghrai.vercel.app/api/auth/reset-password", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://kashishsinghrai.vercel.app",
          host: "kashishsinghrai.vercel.app",
          "x-forwarded-for": "2.2.2.3",
        },
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          otp: secondOtp,
          newPassword: "AnotherStrongPassword#2026!",
        }),
      }),
    );
    expect(replayRes.status).toBe(400);
  });

  it("locks OTP after 5 failed attempts, rejects expired OTPs, and enforces forgot-password rate limit", async () => {
    await mobileForgot(
      new Request("https://example.com/api/mobile/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "3.3.3.1" },
        body: JSON.stringify({ email: "kashishsingh.tech@gmail.com" }),
      }),
    );
    const otp = extractOtp(mailMock.sentEmails[0]!.text);
    const wrongOtp = otp === "000000" ? "111111" : "000000";

    for (let i = 0; i < 5; i += 1) {
      const badTry = await mobileReset(
        new Request("https://example.com/api/mobile/auth/reset-password", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "3.3.3.1" },
          body: JSON.stringify({
            email: "kashishsingh.tech@gmail.com",
            otp: wrongOtp,
            newPassword: "Cactus!Harbor!94!Quartz!Orbit",
          }),
        }),
      );
      expect(badTry.status).toBe(400);
    }

    // Even correct OTP must now fail after max 5 attempts exhausted
    const blockedRealOtp = await mobileReset(
      new Request("https://example.com/api/mobile/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "3.3.3.1" },
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          otp,
          newPassword: "Cactus!Harbor!94!Quartz!Orbit",
        }),
      }),
    );
    expect(blockedRealOtp.status).toBe(400);

    // Request fresh OTP, then simulate expiry (> 10 minutes)
    await mobileForgot(
      new Request("https://example.com/api/mobile/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "3.3.3.2" },
        body: JSON.stringify({ email: "kashishsingh.tech@gmail.com" }),
      }),
    );
    const freshOtp = extractOtp(mailMock.sentEmails[1]!.text);
    const activeRow = state.otps.find((o) => o.usedAt === null)!;
    activeRow.expiresAt = new Date(Date.now() - 1000);

    const expiredRes = await mobileReset(
      new Request("https://example.com/api/mobile/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "3.3.3.2" },
        body: JSON.stringify({
          email: "kashishsingh.tech@gmail.com",
          otp: freshOtp,
          newPassword: "Cactus!Harbor!94!Quartz!Orbit",
        }),
      }),
    );
    expect(expiredRes.status).toBe(400);

    // Per-IP rate limit blocks excessive forgot-password requests with 429
    for (let i = 0; i < 5; i += 1) {
      const r = await mobileForgot(
        new Request("https://example.com/api/mobile/auth/forgot-password", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "4.4.4.4" },
          body: JSON.stringify({ email: `other${i}@example.com` }),
        }),
      );
      expect(r.status).toBe(200);
    }
    const limited = await mobileForgot(
      new Request("https://example.com/api/mobile/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "4.4.4.4" },
        body: JSON.stringify({ email: "kashishsingh.tech@gmail.com" }),
      }),
    );
    expect(limited.status).toBe(429);
  });

  it("returns public uploaded image URL cleanly on POST /api/mobile/media/upload with or without explicit alt text", async () => {
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const form = new FormData();
    form.append(
      "file",
      new File([pngBytes], "project-screenshot.png", {
        type: "application/octet-stream",
      }),
    );

    const res = await mobileMediaUpload(
      new Request("https://example.com/api/mobile/media/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${validAccessToken}` },
        body: form,
      }),
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      url: string;
      publicUrl: string;
      media: { url: string; mimeType: string; alt: string };
    };
    expect(json.url).toBe(
      "https://res.cloudinary.com/demo/image/upload/v1/portfolio-media/shot.png",
    );
    expect(json.publicUrl).toBe(json.url);
    expect(json.media.url).toBe(json.url);
    expect(json.media.mimeType).toBe("image/png");
    expect(json.media.alt).toBe("project screenshot");
  });

  it("delivers OTP to ADMIN_RESET_EMAIL when configured and resets the owner password", async () => {
    process.env.ADMIN_RESET_EMAIL = "backup-inbox@example.com";
    resetEnvCacheForTests();

    const forgotRes = await mobileForgot(
      new Request("https://example.com/api/mobile/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "5.5.5.5" },
        body: JSON.stringify({ email: "Backup-Inbox@example.com" }),
      }),
    );
    expect(forgotRes.status).toBe(200);
    expect(mailMock.sentEmails).toHaveLength(1);
    expect(mailMock.sentEmails[0]!.to).toBe("backup-inbox@example.com");

    const otp = extractOtp(mailMock.sentEmails[0]!.text);
    const nextPassword = "Cedar!Lantern!72!Harbor!Mint";
    const resetRes = await mobileReset(
      new Request("https://example.com/api/mobile/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "5.5.5.5" },
        body: JSON.stringify({
          email: "backup-inbox@example.com",
          otp,
          newPassword: nextPassword,
        }),
      }),
    );
    expect(resetRes.status).toBe(200);
    expect(await verifyPassword(state.users[0]!.passwordHash, nextPassword)).toBe(true);
  });
});
