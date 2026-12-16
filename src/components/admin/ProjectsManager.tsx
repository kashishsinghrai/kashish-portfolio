"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DataTable,
  type AdminColumnDef,
} from "@/components/admin/DataTable";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUpDown,
  ExternalLink,
  Star,
  ArrowLeft,
} from "lucide-react";
import {
  createProject,
  updateProject,
  reorderProjects,
  softDeleteProject,
  restoreProject,
} from "@/lib/actions/projects";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { toSlug } from "@/lib/slugify";
import { useUnsavedChangesWarning } from "@/lib/hooks/useUnsavedChanges";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { SortableList } from "@/components/admin/SortableList";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { MarkdownEditor } from "@/components/admin/MarkdownEditor";
import {
  TrashSection,
  type TrashedItemSummary,
} from "@/components/admin/TrashSection";

export interface AdminProjectItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  longDescription: string;
  role: string | null;
  problem: string | null;
  approach: string | null;
  architectureDiagram: string | null;
  challenges: string | null;
  results: string | null;
  techTags: string[];
  liveUrl: string | null;
  githubUrl: string | null;
  docsUrl: string | null;
  coverImage: string | null;
  featured: boolean;
  startDate: string | null;
  endDate: string | null;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
  metrics: Array<{ label: string; value: string }>;
  screenshots: Array<{ url: string; alt: string; caption: string }>;
}

interface ProjectFormState {
  id?: string;
  title: string;
  slug: string;
  summary: string;
  longDescription: string;
  role: string;
  problem: string;
  approach: string;
  architectureDiagram: string;
  challenges: string;
  results: string;
  techTagsInput: string;
  liveUrl: string;
  githubUrl: string;
  docsUrl: string;
  coverImage: string;
  startDate: string;
  endDate: string;
  featured: boolean;
  status: "DRAFT" | "PUBLISHED";
  metrics: Array<{ label: string; value: string }>;
  screenshots: Array<{ url: string; alt: string; caption: string }>;
}

const EMPTY_FORM: ProjectFormState = {
  title: "",
  slug: "",
  summary: "",
  longDescription: "",
  role: "",
  problem: "",
  approach: "",
  architectureDiagram: "",
  challenges: "",
  results: "",
  techTagsInput: "",
  liveUrl: "",
  githubUrl: "",
  docsUrl: "",
  coverImage: "",
  startDate: "",
  endDate: "",
  featured: false,
  status: "DRAFT",
  metrics: [],
  screenshots: [],
};

function projectToForm(item: AdminProjectItem): ProjectFormState {
  return {
    id: item.id,
    title: item.title,
    slug: item.slug,
    summary: item.summary,
    longDescription: item.longDescription,
    role: item.role ?? "",
    problem: item.problem ?? "",
    approach: item.approach ?? "",
    architectureDiagram: item.architectureDiagram ?? "",
    challenges: item.challenges ?? "",
    results: item.results ?? "",
    techTagsInput: item.techTags.join(", "),
    liveUrl: item.liveUrl ?? "",
    githubUrl: item.githubUrl ?? "",
    docsUrl: item.docsUrl ?? "",
    coverImage: item.coverImage ?? "",
    startDate: item.startDate ?? "",
    endDate: item.endDate ?? "",
    featured: item.featured,
    status: item.status,
    metrics: item.metrics,
    screenshots: item.screenshots,
  };
}

export function ProjectsManager({
  initialProjects,
  initialTrashed,
  dbAvailable,
}: {
  initialProjects: AdminProjectItem[];
  initialTrashed: TrashedItemSummary[];
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [pendingOrder, setPendingOrder] = React.useState<string[] | null>(null);
  const [mode, setMode] = React.useState<"table" | "reorder" | "form">("table");
  const [form, setForm] = React.useState<ProjectFormState>(EMPTY_FORM);
  const [slugLocked, setSlugLocked] = React.useState(false);
  const [isDirty, setIsDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<AdminProjectItem | null>(
    null,
  );
  const [deleting, setDeleting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const projects = React.useMemo(() => {
    if (!pendingOrder || pendingOrder.length !== initialProjects.length) {
      return initialProjects;
    }
    const byId = new Map(initialProjects.map((p) => [p.id, p]));
    const mapped = pendingOrder
      .map((id) => byId.get(id))
      .filter((p): p is AdminProjectItem => Boolean(p));
    return mapped.length === initialProjects.length ? mapped : initialProjects;
  }, [initialProjects, pendingOrder]);
  const trashed = initialTrashed;

  useUnsavedChangesWarning(mode === "form" && isDirty);

  const updateField = <K extends keyof ProjectFormState>(
    key: K,
    value: ProjectFormState[K],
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

  const openNew = () => {
    setForm(EMPTY_FORM);
    setSlugLocked(false);
    setIsDirty(false);
    setMode("form");
  };

  const openEdit = (item: AdminProjectItem) => {
    setForm(projectToForm(item));
    setSlugLocked(true);
    setIsDirty(false);
    setMode("form");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title,
      slug: form.slug || toSlug(form.title),
      summary: form.summary,
      longDescription: form.longDescription,
      role: form.role || null,
      problem: form.problem || null,
      approach: form.approach || null,
      architectureDiagram: form.architectureDiagram || null,
      challenges: form.challenges || null,
      results: form.results || null,
      techTags: form.techTagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      liveUrl: form.liveUrl,
      githubUrl: form.githubUrl,
      docsUrl: form.docsUrl,
      coverImage: form.coverImage,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      featured: form.featured,
      status: form.status,
      metrics: form.metrics.filter((m) => m.label.trim() && m.value.trim()),
      screenshots: form.screenshots.filter((s) => s.url.trim() && s.alt.trim()),
    };

    try {
      const csrf = getClientCsrfToken();
      if (form.id) {
        await updateProject(form.id, payload, csrf);
        toast({
          title: "Project updated",
          description: `"${payload.title}" revalidated on the public site.`,
          variant: "success",
        });
      } else {
        await createProject(payload, csrf);
        toast({
          title: "Project created",
          description: `"${payload.title}" has been saved.`,
          variant: "success",
        });
      }
      setIsDirty(false);
      setMode("table");
      router.refresh();
    } catch (err) {
      toast({
        title: "Failed to save project",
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
      await reorderProjects(nextIds, getClientCsrfToken());
      toast({
        title: "Order saved",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Reorder failed",
        description: err instanceof Error ? err.message : "Could not save order.",
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await softDeleteProject(deleteTarget.id, getClientCsrfToken());
      toast({
        title: "Moved to trash",
        description: `"${deleteTarget.title}" can be restored for 30 days.`,
        variant: "info",
      });
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (id: string) => {
    setRestoringId(id);
    try {
      await restoreProject(id, getClientCsrfToken());
      toast({
        title: "Project restored",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Restore failed",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setRestoringId(null);
    }
  };

  const columns = React.useMemo<AdminColumnDef<AdminProjectItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Project",
        cell: ({ row }) => (
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">
                {row.original.title}
              </span>
              {row.original.featured && (
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              )}
            </div>
            <p className="mt-0.5 line-clamp-1 text-xs text-muted">
              /{row.original.slug}
            </p>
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
        accessorKey: "techTags",
        header: "Stack",
        cell: ({ row }) => (
          <span className="text-xs text-muted">
            {row.original.techTags.slice(0, 3).join(", ")}
            {row.original.techTags.length > 3 ? "…" : ""}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            {row.original.status === "PUBLISHED" && (
              <Link
                href={`/projects/${row.original.slug}`}
                target="_blank"
                aria-label={`View ${row.original.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-elevated hover:text-foreground"
              >
                <ExternalLink className="h-4 w-4" />
              </Link>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Edit ${row.original.title}`}
              onClick={() => openEdit(row.original)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Delete ${row.original.title}`}
              onClick={() => setDeleteTarget(row.original)}
              className="text-danger hover:bg-danger/10"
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
            Projects
          </h1>
          <p className="mt-1 text-sm text-muted">
            Create case studies, reorder featured projects, or manage drafts.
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
                onClick={() =>
                  setMode((prev) => (prev === "reorder" ? "table" : "reorder"))
                }
                disabled={projects.length < 2 || !dbAvailable}
              >
                <ArrowUpDown className="h-4 w-4" />
                {mode === "reorder" ? "Done reordering" : "Reorder"}
              </Button>
              <Button
                type="button"
                onClick={openNew}
                disabled={!dbAvailable}
              >
                <Plus className="h-4 w-4" />
                New Project
              </Button>
            </>
          )}
        </div>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Project edits require PostgreSQL.
        </div>
      )}

      {mode === "table" && (
        <>
          <DataTable
            data={projects}
            columns={columns}
            searchPlaceholder="Filter projects..."
            emptyMessage="No projects yet."
            renderMobileCard={(item) => (
              <div className="surface-card space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-foreground">
                      {item.title}
                    </h2>
                    <p className="text-xs text-muted">/{item.slug}</p>
                  </div>
                  <Badge variant={item.status === "PUBLISHED" ? "accent" : "outline"}>
                    {item.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted line-clamp-2">{item.summary}</p>
                <div className="flex items-center justify-end gap-2 pt-1">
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
            items={trashed}
            restoringId={restoringId}
            onRestore={handleRestore}
          />
        </>
      )}

      {mode === "reorder" && (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Drag handles to set display priority. Featured items appear on the home page in this order.
          </p>
          <SortableList
            items={projects}
            onReorder={handleReorder}
            renderItem={(item) => (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-foreground">{item.title}</p>
                  <p className="text-xs text-muted">/{item.slug}</p>
                </div>
                <Badge variant={item.status === "PUBLISHED" ? "accent" : "outline"}>
                  {item.status}
                </Badge>
              </div>
            )}
          />
        </div>
      )}

      {mode === "form" && (
        <form onSubmit={handleSave} className="surface-card space-y-6 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Title *
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Slug *
              </label>
              <input
                required
                value={form.slug}
                onChange={(e) => {
                  setSlugLocked(true);
                  updateField("slug", e.target.value);
                }}
                pattern="^[a-z0-9-]+$"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              One-line summary *
            </label>
            <input
              required
              maxLength={500}
              value={form.summary}
              onChange={(e) => updateField("summary", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Role
              </label>
              <input
                value={form.role}
                onChange={(e) => updateField("role", e.target.value)}
                placeholder="Sole developer"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Start date
              </label>
              <input
                value={form.startDate}
                onChange={(e) => updateField("startDate", e.target.value)}
                placeholder="Aug 2026"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                End date
              </label>
              <input
                value={form.endDate}
                onChange={(e) => updateField("endDate", e.target.value)}
                placeholder="Present"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Tech stack tags (comma-separated)
              </label>
              <input
                value={form.techTagsInput}
                onChange={(e) => updateField("techTagsInput", e.target.value)}
                placeholder="Next.js, TypeScript, Prisma, PostgreSQL"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Cover image URL
              </label>
              <input
                value={form.coverImage}
                onChange={(e) => updateField("coverImage", e.target.value)}
                placeholder="/uploads/project-cover.webp"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Live URL
              </label>
              <input
                value={form.liveUrl}
                onChange={(e) => updateField("liveUrl", e.target.value)}
                placeholder="https://..."
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                GitHub URL
              </label>
              <input
                value={form.githubUrl}
                onChange={(e) => updateField("githubUrl", e.target.value)}
                placeholder="https://github.com/..."
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Docs URL
              </label>
              <input
                value={form.docsUrl}
                onChange={(e) => updateField("docsUrl", e.target.value)}
                placeholder="https://..."
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <MarkdownEditor
            label="Full Overview (Markdown) *"
            required
            rows={8}
            value={form.longDescription}
            onChange={(val) => updateField("longDescription", val)}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <MarkdownEditor
              label="Problem Statement"
              rows={5}
              value={form.problem}
              onChange={(val) => updateField("problem", val)}
            />
            <MarkdownEditor
              label="Approach & Architecture"
              rows={5}
              value={form.approach}
              onChange={(val) => updateField("approach", val)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Architecture Diagram (Mermaid flowchart syntax)
            </label>
            <textarea
              rows={4}
              value={form.architectureDiagram}
              onChange={(e) =>
                updateField("architectureDiagram", e.target.value)
              }
              placeholder="flowchart LR&#10;  Client --> API&#10;  API --> Postgres"
              className="w-full rounded-xl border border-border bg-elevated/60 p-4 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <MarkdownEditor
              label="Challenges & Lessons"
              rows={5}
              value={form.challenges}
              onChange={(val) => updateField("challenges", val)}
            />
            <MarkdownEditor
              label="Measured Results (Verified Only)"
              rows={5}
              value={form.results}
              onChange={(val) => updateField("results", val)}
            />
          </div>

          {/* Screenshots */}
          <div className="space-y-3 rounded-xl border border-border bg-elevated/30 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Screenshots
              </span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  updateField("screenshots", [
                    ...form.screenshots,
                    { url: "", alt: "", caption: "" },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add screenshot
              </Button>
            </div>
            {form.screenshots.map((shot, index) => (
              <div
                key={index}
                className="grid grid-cols-1 gap-2 sm:grid-cols-3"
              >
                <input
                  value={shot.url}
                  onChange={(e) => {
                    const next = [...form.screenshots];
                    next[index] = { ...shot, url: e.target.value };
                    updateField("screenshots", next);
                  }}
                  placeholder="Image URL"
                  className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
                />
                <input
                  value={shot.alt}
                  onChange={(e) => {
                    const next = [...form.screenshots];
                    next[index] = { ...shot, alt: e.target.value };
                    updateField("screenshots", next);
                  }}
                  placeholder="Required alt text"
                  className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
                />
                <div className="flex gap-2">
                  <input
                    value={shot.caption}
                    onChange={(e) => {
                      const next = [...form.screenshots];
                      next[index] = { ...shot, caption: e.target.value };
                      updateField("screenshots", next);
                    }}
                    placeholder="Caption (optional)"
                    className="h-10 flex-1 rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Remove screenshot"
                    onClick={() =>
                      updateField(
                        "screenshots",
                        form.screenshots.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t border-border pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => updateField("featured", e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              Featured on home page
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Status
              </span>
              <select
                value={form.status}
                onChange={(e) =>
                  updateField(
                    "status",
                    e.target.value as "DRAFT" | "PUBLISHED",
                  )
                }
                className="h-10 rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMode("table")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : form.id ? "Save changes" : "Create project"}
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Move "${deleteTarget?.title ?? ""}" to trash?`}
        description="It will disappear from the public site immediately and remain recoverable in Trash for 30 days."
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
