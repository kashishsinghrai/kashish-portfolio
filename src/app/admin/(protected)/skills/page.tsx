import { getAdminSkills } from "@/lib/actions/skills";
import { getRemainingTrashDays } from "@/lib/trash";
import {
  SkillsManager,
  type AdminSkillCategory,
} from "@/components/admin/SkillsManager";
import type { TrashedItemSummary } from "@/components/admin/TrashSection";

export const instant = false;

async function loadSkills(): Promise<{
  dbAvailable: boolean;
  categories: AdminSkillCategory[];
  trashedCategories: TrashedItemSummary[];
  trashedSkills: TrashedItemSummary[];
}> {
  try {
    const data = await getAdminSkills();
    return {
      dbAvailable: true,
      categories: data.categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        status: cat.status,
        sortOrder: cat.sortOrder,
        skills: cat.skills.map((s) => ({
          id: s.id,
          categoryId: s.categoryId,
          name: s.name,
          level: s.level,
          icon: s.icon,
          status: s.status,
          sortOrder: s.sortOrder,
        })),
      })),
      trashedCategories: data.trashedCategories.map((c) => ({
        id: c.id,
        label: c.name,
        subtitle: `/${c.slug}`,
        remainingDays: c.deletedAt ? getRemainingTrashDays(c.deletedAt) : 30,
      })),
      trashedSkills: data.trashedSkills.map((s) => ({
        id: s.id,
        label: s.name,
        subtitle: `${s.category.name} · ${s.level}`,
        remainingDays: s.deletedAt ? getRemainingTrashDays(s.deletedAt) : 30,
      })),
    };
  } catch {
    return {
      dbAvailable: false,
      categories: [],
      trashedCategories: [],
      trashedSkills: [],
    };
  }
}

export default async function AdminSkillsPage() {
  const data = await loadSkills();
  return (
    <SkillsManager
      initialCategories={data.categories}
      initialTrashedCategories={data.trashedCategories}
      initialTrashedSkills={data.trashedSkills}
      dbAvailable={data.dbAvailable}
    />
  );
}
