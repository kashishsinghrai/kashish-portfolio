import { getAdminPosts } from "@/lib/actions/posts";
import { getRemainingTrashDays } from "@/lib/trash";
import {
  PostsManager,
  type AdminPostItem,
} from "@/components/admin/PostsManager";
import type { TrashedItemSummary } from "@/components/admin/TrashSection";

export const instant = false;

async function loadPosts(): Promise<{
  dbAvailable: boolean;
  items: AdminPostItem[];
  trashed: TrashedItemSummary[];
}> {
  try {
    const data = await getAdminPosts();
    return {
      dbAvailable: true,
      items: data.items.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        summary: p.summary,
        content: p.content,
        coverImage: p.coverImage,
        readTime: p.readTime,
        seoTitle: p.seoTitle,
        seoDescription: p.seoDescription,
        publishedAt: p.publishedAt?.toISOString() ?? null,
        status: p.status,
        tags: p.tags.map((t) => t.name),
      })),
      trashed: data.trashed.map((t) => ({
        id: t.id,
        label: t.title,
        subtitle: `/blog/${t.slug}`,
        remainingDays: t.deletedAt ? getRemainingTrashDays(t.deletedAt) : 30,
      })),
    };
  } catch {
    return { dbAvailable: false, items: [], trashed: [] };
  }
}

export default async function AdminPostsPage() {
  const data = await loadPosts();
  return (
    <PostsManager
      initialPosts={data.items}
      initialTrashed={data.trashed}
      dbAvailable={data.dbAvailable}
    />
  );
}
