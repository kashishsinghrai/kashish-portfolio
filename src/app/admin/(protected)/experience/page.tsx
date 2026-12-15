import { getAdminExperiences } from "@/lib/actions/experience";
import { getRemainingTrashDays } from "@/lib/trash";
import {
  ExperienceManager,
  type AdminExperienceItem,
} from "@/components/admin/ExperienceManager";
import type { TrashedItemSummary } from "@/components/admin/TrashSection";

export const instant = false;

async function loadExperiences(): Promise<{
  dbAvailable: boolean;
  items: AdminExperienceItem[];
  trashed: TrashedItemSummary[];
}> {
  try {
    const data = await getAdminExperiences();
    return {
      dbAvailable: true,
      items: data.items.map((item) => ({
        id: item.id,
        title: item.title,
        organization: item.organization,
        type: item.type,
        startDate: item.startDate,
        endDate: item.endDate,
        description: item.description,
        certificateRef: item.certificateRef,
        certificateUrl: item.certificateUrl,
        status: item.status,
        sortOrder: item.sortOrder,
      })),
      trashed: data.trashed.map((t) => ({
        id: t.id,
        label: t.title,
        subtitle: t.organization,
        remainingDays: t.deletedAt ? getRemainingTrashDays(t.deletedAt) : 30,
      })),
    };
  } catch {
    return { dbAvailable: false, items: [], trashed: [] };
  }
}

export default async function AdminExperiencePage() {
  const data = await loadExperiences();
  return (
    <ExperienceManager
      initialItems={data.items}
      initialTrashed={data.trashed}
      dbAvailable={data.dbAvailable}
    />
  );
}
