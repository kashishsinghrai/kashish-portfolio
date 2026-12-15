import { getAdminMedia } from "@/lib/actions/media";
import { getRemainingTrashDays } from "@/lib/trash";
import {
  MediaManager,
  type AdminMediaItem,
} from "@/components/admin/MediaManager";
import type { TrashedItemSummary } from "@/components/admin/TrashSection";

export const instant = false;

async function loadMedia(): Promise<{
  dbAvailable: boolean;
  provider: string;
  items: AdminMediaItem[];
  trashed: TrashedItemSummary[];
}> {
  try {
    const data = await getAdminMedia();
    return {
      dbAvailable: true,
      provider: data.provider,
      items: data.items.map((m) => ({
        id: m.id,
        filename: m.filename,
        url: m.url,
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        alt: m.alt,
        provider: m.provider,
        usedIn: m.usedIn,
        createdAt: m.createdAt.toISOString(),
      })),
      trashed: data.trashed.map((t) => ({
        id: t.id,
        label: t.filename,
        subtitle: t.mimeType,
        remainingDays: t.deletedAt ? getRemainingTrashDays(t.deletedAt) : 30,
      })),
    };
  } catch {
    return {
      dbAvailable: false,
      provider: "local",
      items: [],
      trashed: [],
    };
  }
}

export default async function AdminMediaPage() {
  const data = await loadMedia();
  return (
    <MediaManager
      initialMedia={data.items}
      initialTrashed={data.trashed}
      provider={data.provider}
      dbAvailable={data.dbAvailable}
    />
  );
}
