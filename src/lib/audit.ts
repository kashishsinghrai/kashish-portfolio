import "server-only";
import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";

export async function recordAuditLog(input: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  if (!hasDatabaseUrl()) return;
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        metadata: input.metadata
          ? (JSON.parse(JSON.stringify(input.metadata)) as object)
          : undefined,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.warn(
      "[audit] Failed to record audit log:",
      err instanceof Error ? err.message : "unknown error",
    );
  }
}
