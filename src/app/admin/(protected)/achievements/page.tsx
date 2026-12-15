import { getAdminAchievements } from "@/lib/actions/achievements";
import { getRemainingTrashDays } from "@/lib/trash";
import {
  AchievementsManager,
  type AdminAchievementItem,
} from "@/components/admin/AchievementsManager";
import type { TrashedItemSummary } from "@/components/admin/TrashSection";

export const instant = false;

async function loadAchievements(): Promise<{
  dbAvailable: boolean;
  items: AdminAchievementItem[];
  trashed: TrashedItemSummary[];
}> {
  try {
    const data = await getAdminAchievements();
    return {
      dbAvailable: true,
      items: data.items.map((item) => ({
        id: item.id,
        title: item.title,
        issuer: item.issuer,
        year: item.year,
        description: item.description,
        url: item.url,
        status: item.status,
        sortOrder: item.sortOrder,
      })),
      trashed: data.trashed.map((t) => ({
        id: t.id,
        label: t.title,
        subtitle: `${t.issuer} · ${t.year}`,
        remainingDays: t.deletedAt ? getRemainingTrashDays(t.deletedAt) : 30,
      })),
    };
  } catch {
    return { dbAvailable: false, items: [], trashed: [] };
  }
}

export default async function AdminAchievementsPage() {
  const data = await loadAchievements();
  return (
    <AchievementsManager
      initialItems={data.items}
      initialTrashed={data.trashed}
      dbAvailable={data.dbAvailable}
    />
  );
}
