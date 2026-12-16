import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth";
import { createDatabaseSession } from "@/lib/session";
import { assertSameOrigin } from "@/lib/csrf";
import { recordAuditLog } from "@/lib/audit";
import {
  checkRateLimit,
  extractClientIp,
  hashClientIp,
} from "@/lib/rate-limit";
import { verifyTotpCode } from "@/lib/totp";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  totpCode: z.string().trim().optional(),
});

export async function POST(req: Request) {
  try {
    if (!assertSameOrigin(req)) {
      return Response.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const clientIp = extractClientIp(req);
    const ipHash = hashClientIp(clientIp);
    const rl = await checkRateLimit(`auth:${ipHash}`, 10, 15 * 60);
    if (!rl.allowed) {
      return Response.json(
        {
          error: `Too many login attempts. Retry in ${Math.ceil(rl.retryAfterSeconds / 60)} minutes.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        },
      );
    }

    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return Response.json(
        { error: "Valid email and password are required." },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.adminUser.findUnique({ where: { email } });

    if (!user) {
      return Response.json({ error: "Invalid credentials." }, { status: 401 });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const waitMins = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000,
      );
      return Response.json(
        {
          error: `Account temporarily locked due to failed logins. Retry in ${waitMins} minutes.`,
        },
        { status: 423 },
      );
    }

    const isValid = await verifyPassword(user.passwordHash, parsed.data.password);
    if (!isValid) {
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
        action: shouldLock ? "LOGIN_LOCKED" : "LOGIN_FAILED",
        entityType: "AdminUser",
        entityId: user.id,
        summary: shouldLock
          ? `Account locked after ${MAX_FAILED_ATTEMPTS} failed login attempts`
          : "Failed login attempt",
        ipAddress: ipHash,
      });
      return Response.json({ error: "Invalid credentials." }, { status: 401 });
    }

    if (user.totpEnabled && user.totpSecret) {
      if (!parsed.data.totpCode) {
        return Response.json(
          { requiresTotp: true, error: "Two-factor code required." },
          { status: 200 },
        );
      }
      const validTotp = verifyTotpCode(
        user.totpSecret,
        parsed.data.totpCode,
        true,
      );
      if (!validTotp) {
        return Response.json(
          { requiresTotp: true, error: "Invalid 6-digit authentication code." },
          { status: 401 },
        );
      }
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil !== null) {
      await prisma.adminUser.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    const { sessionId } = await createDatabaseSession({
      userId: user.id,
      email: user.email,
      role: user.role,
      userAgent: req.headers.get("user-agent"),
      ipAddress: ipHash,
    });

    await recordAuditLog({
      actorId: user.id,
      action: "LOGIN_SUCCESS",
      entityType: "Session",
      entityId: sessionId,
      summary: `Signed in (${user.email})`,
      ipAddress: ipHash,
    });

    return Response.json({ success: true });
  } catch (error) {
    console.error("[AUTH] Login failed:", error);
    return Response.json({ error: "Internal server error." }, { status: 500 });
  }
}
