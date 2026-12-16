import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { hashPassword } from "./password";
import { adminPasswordSchema } from "./seed-env";

const databaseUrlSchema = z
  .string()
  .trim()
  .min(1, "DATABASE_URL is required.")
  .refine(
    (val) => /^postgres(?:ql)?:\/\//i.test(val),
    "DATABASE_URL must be a valid PostgreSQL connection string.",
  );

export interface ResetPasswordDbClient {
  adminUser: {
    findMany(args: {
      orderBy?: { createdAt: "asc" | "desc" };
      select: { id: true; email: true };
    }): Promise<Array<{ id: string; email: string }>>;
    update(args: {
      where: { id: string };
      data: {
        passwordHash: string;
        failedLoginAttempts: number;
        lockedUntil: null;
      };
    }): Promise<unknown>;
  };
  session: {
    updateMany(args: {
      where: { revokedAt: null };
      data: { revokedAt: Date };
    }): Promise<{ count: number }>;
  };
  auditLog: {
    create(args: {
      data: {
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        summary: string;
        metadata: { source: string; revokedSessions: number };
      };
    }): Promise<unknown>;
  };
  $transaction?: <T>(
    fn: (tx: ResetPasswordDbClient) => Promise<T>,
  ) => Promise<T>;
}

/**
 * Populates process.env.DATABASE_URL from a local .env file only if it is
 * not already present in the process environment. Reads only DATABASE_URL.
 */
export function loadDatabaseUrlFromEnvFile(
  cwd: string = process.cwd(),
): void {
  if (process.env.DATABASE_URL?.trim()) return;

  const envPath = path.join(cwd, ".env");
  if (!existsSync(envPath)) return;

  const content = readFileSync(envPath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^DATABASE_URL\s*=\s*(.+)$/.exec(line);
    if (!match?.[1]) continue;

    let value = match[1].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (value) {
      process.env.DATABASE_URL = value;
    }
    break;
  }
}

/**
 * Validates that DATABASE_URL is configured for password reset without requiring
 * any other runtime or seed environment variables.
 */
export function parseResetDatabaseUrl(
  env: Record<string, string | undefined>,
): string {
  const parsed = databaseUrlSchema.safeParse(env.DATABASE_URL ?? "");
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid DATABASE_URL.";
    throw new Error(`Cannot reset admin password: ${message}`);
  }
  return parsed.data;
}

/**
 * Validates the new password (>= 14 chars), updates the owner account with an
 * Argon2id hash, revokes all active sessions, and writes an audit log entry.
 */
export async function resetAdminPassword(input: {
  prisma: ResetPasswordDbClient;
  newPassword: string;
  targetEmail?: string;
}): Promise<{ userId: string; email: string; revokedSessions: number }> {
  const validPassword = adminPasswordSchema.parse(input.newPassword);
  const passwordHash = await hashPassword(validPassword);

  const execute = async (tx: ResetPasswordDbClient) => {
    const users = await tx.adminUser.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true },
    });

    if (users.length === 0) {
      throw new Error(
        "No admin user found in the database. Run 'npm run db:seed' first.",
      );
    }

    let target = users[0]!;
    if (input.targetEmail) {
      const normalized = input.targetEmail.trim().toLowerCase();
      const matched = users.find((u) => u.email.toLowerCase() === normalized);
      if (!matched) {
        throw new Error(`No admin account matches email ${normalized}.`);
      }
      target = matched;
    } else if (users.length > 1) {
      throw new Error(
        "Multiple admin accounts found. Specify targetEmail to select which account to reset.",
      );
    }

    await tx.adminUser.update({
      where: { id: target.id },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    const revoked = await tx.session.updateMany({
      where: { revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        actorId: target.id,
        action: "CLI_RESET_PASSWORD",
        entityType: "AdminUser",
        entityId: target.id,
        summary: `Reset password via CLI and revoked ${revoked.count} active session(s)`,
        metadata: {
          source: "cli",
          revokedSessions: revoked.count,
        },
      },
    });

    return {
      userId: target.id,
      email: target.email,
      revokedSessions: revoked.count,
    };
  };

  if (typeof input.prisma.$transaction === "function") {
    return input.prisma.$transaction(execute);
  }
  return execute(input.prisma);
}
