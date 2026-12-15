import { getAdminMessages } from "@/lib/actions/messages";
import { getRemainingTrashDays } from "@/lib/trash";
import {
  MessagesManager,
  type AdminMessageItem,
} from "@/components/admin/MessagesManager";
import type { TrashedItemSummary } from "@/components/admin/TrashSection";

export const instant = false;

async function loadMessages(): Promise<{
  dbAvailable: boolean;
  items: AdminMessageItem[];
  trashed: TrashedItemSummary[];
}> {
  try {
    const data = await getAdminMessages();
    return {
      dbAvailable: true,
      items: data.items.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        subject: m.subject,
        body: m.body,
        read: m.read,
        archived: m.archived,
        createdAt: m.createdAt.toISOString(),
      })),
      trashed: data.trashed.map((t) => ({
        id: t.id,
        label: `${t.name} (${t.email})`,
        subtitle: t.subject ?? "Contact message",
        remainingDays: t.deletedAt ? getRemainingTrashDays(t.deletedAt) : 30,
      })),
    };
  } catch {
    return { dbAvailable: false, items: [], trashed: [] };
  }
}

export default async function AdminMessagesPage() {
  const data = await loadMessages();
  return (
    <MessagesManager
      initialMessages={data.items}
      initialTrashed={data.trashed}
      dbAvailable={data.dbAvailable}
    />
  );
}
