import { getAdminProjects } from "@/lib/actions/projects";
import { getRemainingTrashDays } from "@/lib/trash";
import {
  ProjectsManager,
  type AdminProjectItem,
} from "@/components/admin/ProjectsManager";
import type { TrashedItemSummary } from "@/components/admin/TrashSection";

export const instant = false;

async function loadProjects(): Promise<{
  dbAvailable: boolean;
  items: AdminProjectItem[];
  trashed: TrashedItemSummary[];
}> {
  try {
    const data = await getAdminProjects();
    return {
      dbAvailable: true,
      items: data.items.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        summary: p.summary,
        longDescription: p.longDescription,
        role: p.role,
        problem: p.problem,
        approach: p.approach,
        architectureDiagram: p.architectureDiagram,
        challenges: p.challenges,
        results: p.results,
        techTags: p.techTags,
        liveUrl: p.liveUrl,
        githubUrl: p.githubUrl,
        docsUrl: p.docsUrl,
        coverImage: p.coverImage,
        featured: p.featured,
        startDate: p.startDate,
        endDate: p.endDate,
        status: p.status,
        sortOrder: p.sortOrder,
        metrics: Array.isArray(p.metrics)
          ? (p.metrics as Array<{ label: string; value: string }>)
          : [],
        screenshots: p.images.map((img) => ({
          url: img.url,
          alt: img.alt,
          caption: img.caption ?? "",
        })),
      })),
      trashed: data.trashed.map((t) => ({
        id: t.id,
        label: t.title,
        subtitle: `/${t.slug}`,
        remainingDays: t.deletedAt ? getRemainingTrashDays(t.deletedAt) : 30,
      })),
    };
  } catch {
    return { dbAvailable: false, items: [], trashed: [] };
  }
}

export default async function AdminProjectsPage() {
  const data = await loadProjects();
  return (
    <ProjectsManager
      initialProjects={data.items}
      initialTrashed={data.trashed}
      dbAvailable={data.dbAvailable}
    />
  );
}
