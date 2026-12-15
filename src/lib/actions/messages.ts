"use server";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { formatMessagesCsv } from "@/lib/csv";
import { getTrashCutoffDate } from "@/lib/trash";
import { recordIdSchema } from "@/lib/validation";

export async function getAdminMessages() {
  await requireAuth();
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

export async function setMessageReadAction(
  id: string,
  read: boolean,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const msg = await prisma.message.update({
    where: { id: recordIdSchema.parse(id) },
    data: { read },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: read ? "MESSAGE_MARK_READ" : "MESSAGE_MARK_UNREAD",
    entityType: "Message",
    entityId: msg.id,
    summary: `Marked message from ${msg.name} as ${read ? "read" : "unread"}`,
  });

  return msg;
}

export async function setMessageArchivedAction(
  id: string,
  archived: boolean,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const msg = await prisma.message.update({
    where: { id: recordIdSchema.parse(id) },
    data: { archived, read: true },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: archived ? "MESSAGE_ARCHIVE" : "MESSAGE_UNARCHIVE",
    entityType: "Message",
    entityId: msg.id,
    summary: `${archived ? "Archived" : "Unarchived"} message from ${msg.name}`,
  });

  return msg;
}

export async function softDeleteMessage(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const msg = await prisma.message.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_MESSAGE",
    entityType: "Message",
    entityId: msg.id,
    summary: `Moved message from ${msg.name} to trash`,
  });

  return { success: true };
}

export async function restoreMessage(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const msg = await prisma.message.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_MESSAGE",
    entityType: "Message",
    entityId: msg.id,
    summary: `Restored message from ${msg.name} from trash`,
  });

  return msg;
}

export async function exportMessagesCsvAction(csrfToken?: string) {
  const session = await requireAuth(csrfToken);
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

  await recordAuditLog({
    actorId: session.sub,
    action: "EXPORT_MESSAGES_CSV",
    entityType: "Message",
    summary: `Exported ${messages.length} contact messages to CSV`,
  });

  return {
    csv,
    filename: `portfolio-messages-${new Date().toISOString().slice(0, 10)}.csv`,
  };
}
