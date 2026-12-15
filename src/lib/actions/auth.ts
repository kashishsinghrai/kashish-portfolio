"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import {
  isAuthenticated,
  requireAuth,
  revokeAllSessionsForUser,
  revokeCurrentSession,
} from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { createTotpEnrollment, verifyTotpCode } from "@/lib/totp";

export async function checkAuthAction(): Promise<boolean> {
  return isAuthenticated();
}

export async function logoutAction(): Promise<never> {
  const session = await requireAuth().catch(() => null);
  await revokeCurrentSession();
  if (session) {
    await recordAuditLog({
      actorId: session.sub,
      action: "LOGOUT",
      entityType: "Session",
      entityId: session.sid,
      summary: `Signed out (${session.email})`,
    });
  }
  redirect("/admin/login");
}

export async function signOutEverywhereAction(csrfToken?: string): Promise<{
  success: boolean;
}> {
  const session = await requireAuth(csrfToken);
  await revokeAllSessionsForUser(session.sub);
  await recordAuditLog({
    actorId: session.sub,
    action: "SIGN_OUT_EVERYWHERE",
    entityType: "Session",
    summary: `Revoked all active sessions for ${session.email}`,
  });
  return { success: true };
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(12, "New password must be at least 12 characters."),
  csrfToken: z.string().optional(),
});

export async function changePasswordAction(
  input: z.input<typeof changePasswordSchema>,
): Promise<{ success: boolean }> {
  const parsed = changePasswordSchema.parse(input);
  const session = await requireAuth(parsed.csrfToken);

  const user = await prisma.adminUser.findUnique({
    where: { id: session.sub },
  });
  if (!user) throw new Error("Account not found.");

  const validCurrent = await verifyPassword(
    user.passwordHash,
    parsed.currentPassword,
  );
  if (!validCurrent) {
    throw new Error("Current password is incorrect.");
  }

  const nextHash = await hashPassword(parsed.newPassword);
  await prisma.adminUser.update({
    where: { id: user.id },
    data: { passwordHash: nextHash },
  });

  await recordAuditLog({
    actorId: user.id,
    action: "CHANGE_PASSWORD",
    entityType: "AdminUser",
    entityId: user.id,
    summary: "Updated admin account password",
  });

  return { success: true };
}

export async function getSecurityStatusAction() {
  const session = await requireAuth();
  const user = await prisma.adminUser.findUnique({
    where: { id: session.sub },
    select: {
      email: true,
      totpEnabled: true,
      updatedAt: true,
    },
  });
  const activeSessions = await prisma.session.count({
    where: {
      userId: session.sub,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  return {
    email: user?.email ?? session.email,
    totpEnabled: user?.totpEnabled ?? false,
    activeSessions,
  };
}

export async function beginTotpSetupAction(csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const setup = await createTotpEnrollment(session.email);
  return {
    secretBase32: setup.secretBase32,
    encryptedSecret: setup.encryptedSecret,
    qrDataUrl: setup.qrDataUrl,
  };
}

export async function enableTotpAction(input: {
  encryptedSecret: string;
  code: string;
  csrfToken?: string;
}) {
  const session = await requireAuth(input.csrfToken);
  const ok = verifyTotpCode(input.encryptedSecret, input.code, true);
  if (!ok) {
    throw new Error("Invalid 6-digit verification code.");
  }

  await prisma.adminUser.update({
    where: { id: session.sub },
    data: {
      totpSecret: input.encryptedSecret,
      totpEnabled: true,
    },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "ENABLE_TOTP",
    entityType: "AdminUser",
    entityId: session.sub,
    summary: "Enabled two-factor authentication (TOTP)",
  });

  return { success: true };
}

export async function disableTotpAction(input: {
  password: string;
  csrfToken?: string;
}) {
  const session = await requireAuth(input.csrfToken);
  const user = await prisma.adminUser.findUnique({
    where: { id: session.sub },
  });
  if (!user) throw new Error("Account not found.");

  const ok = await verifyPassword(user.passwordHash, input.password);
  if (!ok) throw new Error("Password is incorrect.");

  await prisma.adminUser.update({
    where: { id: user.id },
    data: { totpEnabled: false, totpSecret: null },
  });

  await recordAuditLog({
    actorId: user.id,
    action: "DISABLE_TOTP",
    entityType: "AdminUser",
    entityId: user.id,
    summary: "Disabled two-factor authentication (TOTP)",
  });

  return { success: true };
}
