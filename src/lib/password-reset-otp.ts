import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getAuthSecret, getEnv, hasDatabaseUrl } from "@/lib/env";
import { isEmailDeliveryConfigured, sendTransactionalEmail } from "@/lib/mailer";
import { hashPassword } from "@/lib/password";
import { evaluatePasswordStrength } from "@/lib/password-strength";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordAuditLog } from "@/lib/audit";
import { ServiceError } from "@/lib/services/context";

export const RESET_OTP_TTL_MINUTES = 10;
export const RESET_OTP_MAX_ATTEMPTS = 5;

const FORGOT_GENERIC_MESSAGE =
  "If an admin account matches this email, a 6-digit verification code has been sent.";
const INVALID_RESET_MESSAGE = "Invalid or expired reset code.";

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
});

export const resetPasswordOtpSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code."),
  newPassword: z.string().min(1, "New password is required."),
});

function hashLookupKey(value: string): string {
  return crypto.createHash("sha256").update(value.toLowerCase()).digest("hex").slice(0, 32);
}

async function resolveAdminUserForReset(submittedEmail: string) {
  const normalized = submittedEmail.toLowerCase();
  const direct = await prisma.adminUser.findUnique({ where: { email: normalized } });
  if (direct) return direct;

  const overrideEmail = getEnv().ADMIN_RESET_EMAIL?.toLowerCase();
  if (overrideEmail && normalized === overrideEmail) {
    return prisma.adminUser.findFirst({ orderBy: { createdAt: "asc" } });
  }
  return null;
}

export function generateOtpCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashResetOtp(input: {
  otpId: string;
  userId: string;
  otp: string;
}): string {
  const secret = getAuthSecret();
  return crypto
    .createHmac("sha256", `otp-reset:${secret}`)
    .update(`${input.otpId}:${input.userId}:${input.otp}`)
    .digest("hex");
}

export function verifyResetOtpHash(input: {
  otpId: string;
  userId: string;
  otp: string;
  expectedHash: string;
}): boolean {
  const computed = hashResetOtp({
    otpId: input.otpId,
    userId: input.userId,
    otp: input.otp,
  });
  const a = Buffer.from(computed, "utf-8");
  const b = Buffer.from(input.expectedHash, "utf-8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function requestAdminPasswordResetOtp(
  rawInput: unknown,
  meta: { ipHash: string; source: "mobile" | "web" },
): Promise<{ success: true; message: string }> {
  const ipLimit = await checkRateLimit(`forgot_pw_ip:${meta.ipHash}`, 5, 15 * 60);
  if (!ipLimit.allowed) {
    throw new ServiceError(
      "Too many password reset requests. Please wait before trying again.",
      429,
    );
  }

  const parsed = forgotPasswordSchema.parse(rawInput);
  const email = parsed.email.toLowerCase();

  const emailLimit = await checkRateLimit(
    `forgot_pw_email:${hashLookupKey(email)}`,
    3,
    15 * 60,
  );
  if (!emailLimit.allowed) {
    throw new ServiceError(
      "Too many password reset requests. Please wait before trying again.",
      429,
    );
  }

  if (!hasDatabaseUrl() || !isEmailDeliveryConfigured()) {
    throw new ServiceError(
      "Password reset email delivery is currently unavailable.",
      503,
    );
  }

  const user = await resolveAdminUserForReset(email);
  if (!user) {
    // Burn equivalent HMAC work so missing emails cannot be timed easily.
    hashResetOtp({
      otpId: "missing-user",
      userId: "missing-user",
      otp: "000000",
    });
    return { success: true, message: FORGOT_GENERIC_MESSAGE };
  }

  const recipientEmail = getEnv().ADMIN_RESET_EMAIL || user.email;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_OTP_TTL_MINUTES * 60 * 1000);
  const otpId = crypto.randomUUID();
  const otpCode = generateOtpCode();
  const otpHash = hashResetOtp({ otpId, userId: user.id, otp: otpCode });

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetOtp.deleteMany({
      where: { expiresAt: { lt: now } },
    });
    await tx.passwordResetOtp.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });
    await tx.passwordResetOtp.create({
      data: {
        id: otpId,
        userId: user.id,
        otpHash,
        attempts: 0,
        maxAttempts: RESET_OTP_MAX_ATTEMPTS,
        expiresAt,
        ipHash: meta.ipHash,
      },
    });
  });

  const sent = await sendTransactionalEmail({
    to: recipientEmail,
    subject: "Password reset code — Kashish Portfolio Admin",
    text: [
      `Your 6-digit password reset verification code is: ${otpCode}`,
      "",
      `This code expires in ${RESET_OTP_TTL_MINUTES} minutes and allows up to ${RESET_OTP_MAX_ATTEMPTS} verification attempts.`,
      "If you did not request a password reset, you can ignore this email.",
    ].join("\n"),
  });

  if (!sent.ok) {
    await prisma.passwordResetOtp
      .update({
        where: { id: otpId },
        data: { usedAt: new Date() },
      })
      .catch(() => undefined);
    console.warn("[password-reset] Failed to deliver reset OTP:", sent.error);
    return { success: true, message: FORGOT_GENERIC_MESSAGE };
  }

  await recordAuditLog({
    actorId: user.id,
    action: "PASSWORD_RESET_OTP_REQUESTED",
    entityType: "PasswordResetOtp",
    entityId: otpId,
    summary: `Sent 6-digit password reset code to ${recipientEmail}`,
    ipAddress: meta.ipHash,
    metadata: { source: meta.source },
  });

  return { success: true, message: FORGOT_GENERIC_MESSAGE };
}

export async function verifyOtpAndResetAdminPassword(
  rawInput: unknown,
  meta: { ipHash: string; source: "mobile" | "web" },
): Promise<{
  success: true;
  message: string;
  revokedWebSessions: number;
  revokedMobileSessions: number;
}> {
  const ipLimit = await checkRateLimit(`reset_pw_ip:${meta.ipHash}`, 10, 15 * 60);
  if (!ipLimit.allowed) {
    throw new ServiceError(
      "Too many verification attempts. Please wait before trying again.",
      429,
    );
  }

  const parsed = resetPasswordOtpSchema.parse(rawInput);
  const email = parsed.email.toLowerCase();

  if (!hasDatabaseUrl()) {
    throw new ServiceError("Password reset is currently unavailable.", 503);
  }

  const user = await resolveAdminUserForReset(email);
  if (!user) {
    throw new ServiceError(INVALID_RESET_MESSAGE, 400);
  }

  const strength = evaluatePasswordStrength(parsed.newPassword, [
    email,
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

  const now = new Date();
  const otpRow = await prisma.passwordResetOtp.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!otpRow || otpRow.attempts >= otpRow.maxAttempts) {
    throw new ServiceError(INVALID_RESET_MESSAGE, 400);
  }

  const validOtp = verifyResetOtpHash({
    otpId: otpRow.id,
    userId: user.id,
    otp: parsed.otp,
    expectedHash: otpRow.otpHash,
  });

  if (!validOtp) {
    const nextAttempts = otpRow.attempts + 1;
    const exhausted = nextAttempts >= otpRow.maxAttempts;
    await prisma.passwordResetOtp.update({
      where: { id: otpRow.id },
      data: {
        attempts: nextAttempts,
        ...(exhausted ? { usedAt: now } : {}),
      },
    });
    await recordAuditLog({
      actorId: user.id,
      action: exhausted
        ? "PASSWORD_RESET_OTP_LOCKED"
        : "PASSWORD_RESET_OTP_FAILED",
      entityType: "PasswordResetOtp",
      entityId: otpRow.id,
      summary: exhausted
        ? "Invalidated reset OTP after maximum failed attempts"
        : `Invalid reset OTP attempt (${nextAttempts}/${otpRow.maxAttempts})`,
      ipAddress: meta.ipHash,
      metadata: { source: meta.source },
    });
    throw new ServiceError(INVALID_RESET_MESSAGE, 400);
  }

  const nextHash = await hashPassword(parsed.newPassword);

  const { revokedWeb, revokedMobile } = await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetOtp.updateMany({
      where: {
        id: otpRow.id,
        usedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: otpRow.maxAttempts },
      },
      data: { usedAt: now },
    });

    if (claimed.count !== 1) {
      throw new ServiceError(INVALID_RESET_MESSAGE, 400);
    }

    await tx.passwordResetOtp.deleteMany({
      where: {
        OR: [{ userId: user.id }, { expiresAt: { lt: now } }],
      },
    });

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
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    });

    return {
      revokedWeb: webRes.count,
      revokedMobile: mobileRes.count,
    };
  });

  await recordAuditLog({
    actorId: user.id,
    action: "PASSWORD_RESET_SUCCESS",
    entityType: "AdminUser",
    entityId: user.id,
    summary: `Reset admin password via email OTP (${meta.source}) and revoked ${revokedWeb} web / ${revokedMobile} mobile sessions`,
    ipAddress: meta.ipHash,
    metadata: {
      source: meta.source,
      revokedWebSessions: revokedWeb,
      revokedMobileSessions: revokedMobile,
    },
  });

  return {
    success: true,
    message: "Password updated. All active sessions have been signed out.",
    revokedWebSessions: revokedWeb,
    revokedMobileSessions: revokedMobile,
  };
}
