import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { formatMessagesCsv } from "@/lib/csv";
import { getTrashCutoffDate } from "@/lib/trash";
import { recordIdSchema } from "@/lib/validation";
import {
  writeServiceAudit,
  type ServiceActor,
} from "@/lib/services/context";

export const messageUpdateSchema = z
  .object({
    read: z.boolean().optional(),
    archived: z.boolean().optional(),
  })
  .refine(
    (v) => v.read !== undefined || v.archived !== undefined,
    "At least one of read or archived is required.",
  );

export async function listMessagesForAdmin() {
  const cutoff = getTrashCutoffDate();

  const [items, trashed] = await Promise.all([
    prisma.message.findMany({
      where: { deletedAt: null },
      orderBy: [{ archived: "asc" }, { read: "asc" }, { createdAt: "desc" }],
    }),
    prisma.message.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return { items, trashed };
}

export async function updateMessageFlags(
  id: string,
  input: z.input<typeof messageUpdateSchema>,
  actor: ServiceActor,
) {
  const parsed = messageUpdateSchema.parse(input);
  const effectiveRead =
    parsed.read !== undefined
      ? parsed.read
      : parsed.archived !== undefined
        ? true
        : undefined;

  const msg = await prisma.message.update({
    where: { id: recordIdSchema.parse(id) },
    data: {
      ...(effectiveRead !== undefined ? { read: effectiveRead } : {}),
      ...(parsed.archived !== undefined ? { archived: parsed.archived } : {}),
    },
  });

  if (parsed.archived !== undefined) {
    await writeServiceAudit(actor, {
      action: parsed.archived ? "MESSAGE_ARCHIVE" : "MESSAGE_UNARCHIVE",
      entityType: "Message",
      entityId: msg.id,
      summary: `${parsed.archived ? "Archived" : "Unarchived"} message from ${msg.name}`,
    });
  } else if (parsed.read !== undefined) {
    await writeServiceAudit(actor, {
      action: parsed.read ? "MESSAGE_MARK_READ" : "MESSAGE_MARK_UNREAD",
      entityType: "Message",
      entityId: msg.id,
      summary: `Marked message from ${msg.name} as ${parsed.read ? "read" : "unread"}`,
    });
  }

  return msg;
}

export async function softDeleteMessageRecord(id: string, actor: ServiceActor) {
  const msg = await prisma.message.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await writeServiceAudit(actor, {
    action: "DELETE_MESSAGE",
    entityType: "Message",
    entityId: msg.id,
    summary: `Moved message from ${msg.name} to trash`,
  });

  return { success: true };
}

export async function restoreMessageRecord(id: string, actor: ServiceActor) {
  const msg = await prisma.message.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await writeServiceAudit(actor, {
    action: "RESTORE_MESSAGE",
    entityType: "Message",
    entityId: msg.id,
    summary: `Restored message from ${msg.name} from trash`,
  });

  return msg;
}

export async function exportMessagesCsvForAdmin(actor: ServiceActor) {
  const messages = await prisma.message.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  const csv = formatMessagesCsv(
    messages.map((m) => ({
      id: m.id,
      createdAt: m.createdAt.toISOString(),
      name: m.name,
      email: m.email,
      subject: m.subject,
      body: m.body,
      read: m.read,
      archived: m.archived,
    })),
  );

  await writeServiceAudit(actor, {
    action: "EXPORT_MESSAGES_CSV",
    entityType: "Message",
    summary: `Exported ${messages.length} contact messages to CSV`,
  });

  return {
    csv,
    filename: `portfolio-messages-${new Date().toISOString().slice(0, 10)}.csv`,
  };
}
