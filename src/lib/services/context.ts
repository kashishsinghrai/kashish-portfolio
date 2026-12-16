import "server-only";
import { recordAuditLog } from "@/lib/audit";
import type { PortfolioTag } from "@/lib/cache-tags";

export class ServiceError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
  }
}

export interface ServiceActor {
  actorId: string;
  email?: string;
  source: "web" | "mobile";
  deviceName?: string;
  ipAddress?: string | null;
}

export type CacheInvalidator = (tags: PortfolioTag[], paths?: string[]) => void;

export interface ServiceExecutionContext {
  actor: ServiceActor;
  invalidate: CacheInvalidator;
}

export async function writeServiceAudit(
  actor: ServiceActor,
  entry: {
    action: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await recordAuditLog({
    actorId: actor.actorId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    summary: entry.summary,
    ipAddress: actor.ipAddress ?? null,
    metadata: {
      ...(entry.metadata ?? {}),
      source: actor.source,
      ...(actor.deviceName ? { deviceName: actor.deviceName } : {}),
    },
  });
}
