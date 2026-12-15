"use client";

import * as React from "react";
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
  ArrowLeft,
  CheckCircle2,
  EyeOff,
} from "lucide-react";
import {
  createAchievement,
  reorderAchievements,
  restoreAchievement,
  softDeleteAchievement,
  updateAchievement,
} from "@/lib/actions/achievements";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { useUnsavedChangesWarning } from "@/lib/hooks/useUnsavedChanges";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { SortableList } from "@/components/admin/SortableList";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import {
  TrashSection,
  type TrashedItemSummary,
} from "@/components/admin/TrashSection";

export interface AdminAchievementItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
  description: string | null;
  url: string | null;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
}

interface AchievementFormState {
  id?: string;
  title: string;
  issuer: string;
  year: string;
  description: string;
  url: string;
  status: "DRAFT" | "PUBLISHED";
}

const EMPTY_FORM: AchievementFormState = {
  title: "",
  issuer: "",
  year: "2026",
  description: "",
  url: "",
  status: "DRAFT",
};

export function AchievementsManager({
  initialItems,
  initialTrashed,
  dbAvailable,
}: {
  initialItems: AdminAchievementItem[];
  initialTrashed: TrashedItemSummary[];
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [pendingOrder, setPendingOrder] = React.useState<string[] | null>(null);
  const [mode, setMode] = React.useState<"table" | "reorder" | "form">("table");
  const [form, setForm] = React.useState<AchievementFormState>(EMPTY_FORM);
  const [isDirty, setIsDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] =
    React.useState<AdminAchievementItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const items = React.useMemo(() => {
    if (!pendingOrder || pendingOrder.length !== initialItems.length) {
      return initialItems;
    }
    const byId = new Map(initialItems.map((item) => [item.id, item]));
    const mapped = pendingOrder
      .map((id) => byId.get(id))
      .filter((item): item is AdminAchievementItem => Boolean(item));
    return mapped.length === initialItems.length ? mapped : initialItems;
  }, [initialItems, pendingOrder]);

  useUnsavedChangesWarning(mode === "form" && isDirty);

  const openEdit = (item: AdminAchievementItem) => {
    setForm({
      id: item.id,
      title: item.title,
      issuer: item.issuer,
      year: item.year,
      description: item.description ?? "",
      url: item.url ?? "",
      status: item.status,
    });
    setIsDirty(false);
    setMode("form");
  };

  const toggleStatus = React.useCallback(
    async (item: AdminAchievementItem) => {
      const nextStatus = item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
      try {
        await updateAchievement(
          item.id,
          { status: nextStatus },
          getClientCsrfToken(),
        );
        toast({
          title:
            nextStatus === "PUBLISHED"
              ? "Achievement published"
              : "Moved to draft",
          variant: "success",
        });
        router.refresh();
      } catch {
        toast({ title: "Status update failed", variant: "error" });
      }
    },
    [router, toast],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const csrf = getClientCsrfToken();
      const payload = {
        title: form.title,
        issuer: form.issuer,
        year: form.year,
        description: form.description || null,
        url: form.url,
        status: form.status,
      };
      if (form.id) {
        await updateAchievement(form.id, payload, csrf);
        toast({ title: "Achievement updated", variant: "success" });
      } else {
        await createAchievement(payload, csrf);
        toast({ title: "Achievement created", variant: "success" });
      }
      setIsDirty(false);
      setMode("table");
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not save achievement",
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
      await reorderAchievements(nextIds, getClientCsrfToken());
      toast({ title: "Order saved", variant: "success" });
      router.refresh();
    } catch {
      toast({ title: "Reorder failed", variant: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await softDeleteAchievement(deleteTarget.id, getClientCsrfToken());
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
      await restoreAchievement(id, getClientCsrfToken());
      toast({ title: "Achievement restored", variant: "success" });
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  };

  const columns = React.useMemo<AdminColumnDef<AdminAchievementItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Achievement",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-foreground">{row.original.title}</p>
            <p className="text-xs text-muted">
              {row.original.issuer}
              {row.original.url ? " · Proof link attached" : ""}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "year",
        header: "Year",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted">{row.original.year}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Visibility",
        cell: ({ row }) => (
          <Badge
            variant={row.original.status === "PUBLISHED" ? "accent" : "outline"}
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => toggleStatus(row.original)}
            >
              {row.original.status === "PUBLISHED" ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Hide
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm & Publish
                </>
              )}
            </Button>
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
    [toggleStatus],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Achievements
          </h1>
          <p className="mt-1 text-sm text-muted">
            Seeded items stay in DRAFT until you confirm and publish them to the site.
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
                disabled={items.length < 2 || !dbAvailable}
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
                  setIsDirty(false);
                  setMode("form");
                }}
              >
                <Plus className="h-4 w-4" />
                Add achievement
              </Button>
            </>
          )}
        </div>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Achievement edits require PostgreSQL.
        </div>
      )}

      {mode === "table" && (
        <>
          <DataTable
            data={items}
            columns={columns}
            searchPlaceholder="Filter achievements..."
            renderMobileCard={(item) => (
              <div className="surface-card space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-foreground">
                      {item.title}
                    </h2>
                    <p className="text-xs text-muted">
                      {item.issuer} · {item.year}
                    </p>
                  </div>
                  <Badge variant={item.status === "PUBLISHED" ? "accent" : "outline"}>
                    {item.status}
                  </Badge>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => toggleStatus(item)}
                  >
                    {item.status === "PUBLISHED" ? "Hide" : "Publish"}
                  </Button>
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
          items={items}
          onReorder={handleReorder}
          renderItem={(item) => (
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-foreground">{item.title}</p>
                <p className="text-xs text-muted">
                  {item.issuer} · {item.year}
                </p>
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Title *
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, title: e.target.value }));
                }}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Issuer *
              </label>
              <input
                required
                value={form.issuer}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, issuer: e.target.value }));
                }}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Year *
              </label>
              <input
                required
                value={form.year}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, year: e.target.value }));
                }}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Description (optional)
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => {
                setIsDirty(true);
                setForm((p) => ({ ...p, description: e.target.value }));
              }}
              className="w-full rounded-xl border border-border bg-elevated/60 p-4 text-sm text-foreground"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Certificate / Verification URL (optional)
              </label>
              <input
                value={form.url}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, url: e.target.value }));
                }}
                placeholder="https://..."
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Visibility
              </label>
              <select
                value={form.status}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({
                    ...p,
                    status: e.target.value as "DRAFT" | "PUBLISHED",
                  }));
                }}
                className="h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground"
              >
                <option value="DRAFT">DRAFT (Hidden)</option>
                <option value="PUBLISHED">PUBLISHED</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMode("table")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : form.id ? "Save changes" : "Add achievement"}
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
        description="You can restore deleted items from Trash for 30 days."
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
