import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { verifyPassword } from "@/lib/password";
import {
  loadDatabaseUrlFromEnvFile,
  parseResetDatabaseUrl,
  resetAdminPassword,
  type ResetPasswordDbClient,
} from "@/lib/reset-password";

function createFakeDb(
  users: Array<{ id: string; email: string }>,
  activeSessionCount = 2,
) {
  const updatedUsers: Array<{
    id: string;
    passwordHash: string;
    failedLoginAttempts: number;
    lockedUntil: null;
  }> = [];
  const auditEntries: Array<Record<string, unknown>> = [];
  let revokedCallCount = 0;

  const client: ResetPasswordDbClient = {
    adminUser: {
      async findMany() {
        return users;
      },
      async update({ where, data }) {
        updatedUsers.push({
          id: where.id,
          ...data,
        });
        return { id: where.id };
      },
    },
    session: {
      async updateMany({ where, data }) {
        expect(where.revokedAt).toBeNull();
        expect(data.revokedAt).toBeInstanceOf(Date);
        revokedCallCount += 1;
        return { count: activeSessionCount };
      },
    },
    auditLog: {
      async create({ data }) {
        auditEntries.push(data);
        return { id: "audit-1" };
      },
    },
    async $transaction(fn) {
      return fn(client);
    },
  };

  return {
    client,
    updatedUsers,
    auditEntries,
    getRevokedCallCount: () => revokedCallCount,
  };
}

describe("B7 admin password reset CLI helpers", () => {
  const originalDbUrl = process.env.DATABASE_URL;
  const tempDirs: string[] = [];

  afterEach(() => {
    if (originalDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDbUrl;
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("requires only DATABASE_URL and fails clearly if missing", () => {
    expect(() => parseResetDatabaseUrl({})).toThrow(/DATABASE_URL is required/);
    expect(() =>
      parseResetDatabaseUrl({ DATABASE_URL: "mysql://invalid" }),
    ).toThrow(/PostgreSQL/);
    expect(
      parseResetDatabaseUrl({
        DATABASE_URL: "postgresql://postgres:secret@localhost:5432/portfolio",
      }),
    ).toBe("postgresql://postgres:secret@localhost:5432/portfolio");
  });

  it("loads DATABASE_URL from .env only when unset", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "reset-pw-test-"));
    tempDirs.push(dir);
    writeFileSync(
      path.join(dir, ".env"),
      'AUTH_SECRET="ignored"\nDATABASE_URL="postgresql://user:pass@localhost:5432/testdb"\n',
      "utf-8",
    );

    delete process.env.DATABASE_URL;
    loadDatabaseUrlFromEnvFile(dir);
    expect(process.env.DATABASE_URL).toBe(
      "postgresql://user:pass@localhost:5432/testdb",
    );

    process.env.DATABASE_URL = "postgresql://override@localhost:5432/other";
    loadDatabaseUrlFromEnvFile(dir);
    expect(process.env.DATABASE_URL).toBe(
      "postgresql://override@localhost:5432/other",
    );
  });

  it("rejects passwords shorter than 14 characters", async () => {
    const db = createFakeDb([{ id: "admin-1", email: "kashishsingh.tech@gmail.com" }]);
    await expect(
      resetAdminPassword({ prisma: db.client, newPassword: "too-short-13c" }),
    ).rejects.toThrow(/at least 14 characters/i);
    expect(db.updatedUsers).toHaveLength(0);
    expect(db.auditEntries).toHaveLength(0);
  });

  it("hashes with Argon2id, resets lockout, revokes all sessions, and writes an audit entry", async () => {
    const db = createFakeDb(
      [{ id: "admin-1", email: "kashishsingh.tech@gmail.com" }],
      3,
    );
    const nextPassword = "StrongPortfolioReset#2026";

    const result = await resetAdminPassword({
      prisma: db.client,
      newPassword: nextPassword,
    });

    expect(result).toEqual({
      userId: "admin-1",
      email: "kashishsingh.tech@gmail.com",
      revokedSessions: 3,
    });
    expect(db.updatedUsers).toHaveLength(1);
    expect(db.updatedUsers[0]!.failedLoginAttempts).toBe(0);
    expect(db.updatedUsers[0]!.lockedUntil).toBeNull();
    expect(db.updatedUsers[0]!.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(db.updatedUsers[0]!.passwordHash, nextPassword)).toBe(
      true,
    );
    expect(db.getRevokedCallCount()).toBe(1);
    expect(db.auditEntries).toHaveLength(1);
    expect(db.auditEntries[0]).toMatchObject({
      actorId: "admin-1",
      action: "CLI_RESET_PASSWORD",
      entityType: "AdminUser",
      entityId: "admin-1",
      metadata: { source: "cli", revokedSessions: 3 },
    });
  });
});
