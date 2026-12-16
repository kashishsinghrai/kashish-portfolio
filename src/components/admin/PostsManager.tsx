"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUpDown,
  ArrowLeft,
  ExternalLink,
} from "lucide-react";
import {
  createPost,
  reorderPosts,
  restorePost,
  softDeletePost,
  updatePost,
} from "@/lib/actions/posts";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { toSlug } from "@/lib/slugify";
import { useUnsavedChangesWarning } from "@/lib/hooks/useUnsavedChanges";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import {
  DataTable,
  type AdminColumnDef,
} from "@/components/admin/DataTable";
import { SortableList } from "@/components/admin/SortableList";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { MarkdownEditor } from "@/components/admin/MarkdownEditor";
import {
  TrashSection,
  type TrashedItemSummary,
} from "@/components/admin/TrashSection";

export interface AdminPostItem {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  coverImage: string | null;
  readTime: number;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  status: "DRAFT" | "PUBLISHED";
  tags: string[];
}

interface PostFormState {
  id?: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  coverImage: string;
  readTime: string;
  seoTitle: string;
  seoDescription: string;
  tagsInput: string;
  status: "DRAFT" | "PUBLISHED";
}

const EMPTY_FORM: PostFormState = {
  title: "",
  slug: "",
  summary: "",
  content: "",
  coverImage: "",
  readTime: "",
  seoTitle: "",
  seoDescription: "",
  tagsInput: "",
  status: "DRAFT",
};

export function PostsManager({
  initialPosts,
  initialTrashed,
  dbAvailable,
}: {
  initialPosts: AdminPostItem[];
  initialTrashed: TrashedItemSummary[];
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [pendingOrder, setPendingOrder] = React.useState<string[] | null>(null);
  const [mode, setMode] = React.useState<"table" | "reorder" | "form">("table");
  const [form, setForm] = React.useState<PostFormState>(EMPTY_FORM);
  const [slugLocked, setSlugLocked] = React.useState(false);
  const [isDirty, setIsDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<AdminPostItem | null>(
    null,
  );
  const [deleting, setDeleting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const posts = React.useMemo(() => {
    if (!pendingOrder || pendingOrder.length !== initialPosts.length) {
      return initialPosts;
    }
    const byId = new Map(initialPosts.map((p) => [p.id, p]));
    const mapped = pendingOrder
      .map((id) => byId.get(id))
      .filter((p): p is AdminPostItem => Boolean(p));
    return mapped.length === initialPosts.length ? mapped : initialPosts;
  }, [initialPosts, pendingOrder]);

  useUnsavedChangesWarning(mode === "form" && isDirty);

  const updateField = <K extends keyof PostFormState>(
    key: K,
    value: PostFormState[K],
  ) => {
    setIsDirty(true);
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugLocked && !prev.id) {
        next.slug = toSlug(String(value));
      }
      return next;
    });
  };

  const openEdit = (item: AdminPostItem) => {
    setForm({
      id: item.id,
      title: item.title,
      slug: item.slug,
      summary: item.summary ?? "",
      content: item.content,
      coverImage: item.coverImage ?? "",
      readTime: String(item.readTime),
      seoTitle: item.seoTitle ?? "",
      seoDescription: item.seoDescription ?? "",
      tagsInput: item.tags.join(", "),
      status: item.status,
    });
    setSlugLocked(true);
    setIsDirty(false);
    setMode("form");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const parsedReadTime = Number.parseInt(form.readTime, 10);
    const payload = {
      title: form.title,
      slug: form.slug || toSlug(form.title),
      summary: form.summary || null,
      content: form.content,
      coverImage: form.coverImage,
      ...(Number.isFinite(parsedReadTime) && parsedReadTime > 0
        ? { readTime: parsedReadTime }
        : {}),
      seoTitle: form.seoTitle || null,
      seoDescription: form.seoDescription || null,
      tags: form.tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      status: form.status,
    };

    try {
      const csrf = getClientCsrfToken();
      if (form.id) {
        await updatePost(form.id, payload, csrf);
        toast({ title: "Post updated", variant: "success" });
      } else {
        await createPost(payload, csrf);
        toast({ title: "Post created", variant: "success" });
      }
      setIsDirty(false);
      setMode("table");
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not save post",
        description: err instanceof Error ? err.message : "Validation error.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (nextIds: string[]) => {
    setPendingOrder(nextIds);
    try {
      await reorderPosts(nextIds, getClientCsrfToken());
      toast({ title: "Post order saved", variant: "success" });
      router.refresh();
    } catch {
      toast({ title: "Reorder failed", variant: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await softDeletePost(deleteTarget.id, getClientCsrfToken());
      toast({
        title: "Moved to trash",
        description: `"${deleteTarget.title}" can be restored for 30 days.`,
        variant: "info",
      });
      setDeleteTarget(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (id: string) => {
    setRestoringId(id);
    try {
      await restorePost(id, getClientCsrfToken());
      toast({ title: "Post restored", variant: "success" });
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  };

  const columns = React.useMemo<AdminColumnDef<AdminPostItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-foreground">{row.original.title}</p>
            <p className="text-xs text-muted">/blog/{row.original.slug}</p>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={row.original.status === "PUBLISHED" ? "accent" : "outline"}
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        accessorKey: "readTime",
        header: "Read time",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted">
            {row.original.readTime} min
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            {row.original.status === "PUBLISHED" && (
              <Link
                href={`/blog/${row.original.slug}`}
                target="_blank"
                aria-label={`Read ${row.original.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-elevated hover:text-foreground"
              >
                <ExternalLink className="h-4 w-4" />
              </Link>
            )}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Edit ${row.original.title}`}
              onClick={() => openEdit(row.original)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Delete ${row.original.title}`}
              className="text-danger hover:bg-danger/10"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Blog & Notes
          </h1>
          <p className="mt-1 text-sm text-muted">
            Blog navigation stays hidden automatically until at least one post is published.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {mode === "form" ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMode("table")}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to list
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant={mode === "reorder" ? "primary" : "secondary"}
                disabled={posts.length < 2 || !dbAvailable}
                onClick={() =>
                  setMode((p) => (p === "reorder" ? "table" : "reorder"))
                }
              >
                <ArrowUpDown className="h-4 w-4" />
                {mode === "reorder" ? "Done reordering" : "Reorder"}
              </Button>
              <Button
                type="button"
                disabled={!dbAvailable}
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setSlugLocked(false);
                  setIsDirty(false);
                  setMode("form");
                }}
              >
                <Plus className="h-4 w-4" />
                New Post
              </Button>
            </>
          )}
        </div>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Post edits require PostgreSQL.
        </div>
      )}

      {mode === "table" && (
        <>
          <DataTable
            data={posts}
            columns={columns}
            searchPlaceholder="Filter blog posts..."
            emptyMessage="No blog posts written yet."
            renderMobileCard={(item) => (
              <div className="surface-card space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-foreground">
                      {item.title}
                    </h2>
                    <p className="text-xs text-muted">
                      /blog/{item.slug} · {item.readTime} min read
                    </p>
                  </div>
                  <Badge variant={item.status === "PUBLISHED" ? "accent" : "outline"}>
                    {item.status}
                  </Badge>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </div>
            )}
          />

          <TrashSection
            items={initialTrashed}
            restoringId={restoringId}
            onRestore={handleRestore}
          />
        </>
      )}

      {mode === "reorder" && (
        <SortableList
          items={posts}
          onReorder={handleReorder}
          renderItem={(item) => (
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-foreground">{item.title}</p>
                <p className="text-xs text-muted">/blog/{item.slug}</p>
              </div>
              <Badge variant={item.status === "PUBLISHED" ? "accent" : "outline"}>
                {item.status}
              </Badge>
            </div>
          )}
        />
      )}

      {mode === "form" && (
        <form onSubmit={handleSave} className="surface-card space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Title *
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Slug *
              </label>
              <input
                required
                pattern="^[a-z0-9-]+$"
                value={form.slug}
                onChange={(e) => {
                  setSlugLocked(true);
                  updateField("slug", e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 font-mono text-sm text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Summary
            </label>
            <input
              maxLength={500}
              value={form.summary}
              onChange={(e) => updateField("summary", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Tags (comma-separated)
              </label>
              <input
                value={form.tagsInput}
                onChange={(e) => updateField("tagsInput", e.target.value)}
                placeholder="Backend, PostgreSQL, Next.js"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Cover image URL
              </label>
              <input
                value={form.coverImage}
                onChange={(e) => updateField("coverImage", e.target.value)}
                placeholder="/uploads/post-cover.webp"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Reading time (minutes, optional)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={form.readTime}
                onChange={(e) => updateField("readTime", e.target.value)}
                placeholder="Auto-calculated"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
          </div>

          <MarkdownEditor
            label="Article Content (Markdown) *"
            required
            rows={14}
            value={form.content}
            onChange={(val) => updateField("content", val)}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                SEO Title (optional)
              </label>
              <input
                maxLength={120}
                value={form.seoTitle}
                onChange={(e) => updateField("seoTitle", e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                SEO Description (optional)
              </label>
              <input
                maxLength={300}
                value={form.seoDescription}
                onChange={(e) => updateField("seoDescription", e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <select
              value={form.status}
              onChange={(e) =>
                updateField(
                  "status",
                  e.target.value as "DRAFT" | "PUBLISHED",
                )
              }
              aria-label="Post publish status"
              className="h-11 rounded-xl border border-border bg-surface px-4 text-sm text-foreground"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="PUBLISHED">PUBLISHED</option>
            </select>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMode("table")}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : form.id ? "Save post" : "Create post"}
              </Button>
            </div>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Move "${deleteTarget?.title ?? ""}" to trash?`}
        description="The post will be removed from /blog immediately and remain recoverable for 30 days."
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
