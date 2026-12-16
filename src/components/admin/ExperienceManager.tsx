"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DataTable,
  type AdminColumnDef,
} from "@/components/admin/DataTable";
import { Plus, Pencil, Trash2, ArrowUpDown, ArrowLeft } from "lucide-react";
import {
  createExperience,
  reorderExperiences,
  restoreExperience,
  softDeleteExperience,
  updateExperience,
} from "@/lib/actions/experience";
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

export interface AdminExperienceItem {
  id: string;
  title: string;
  organization: string;
  type: string;
  startDate: string;
  endDate: string | null;
  description: string;
  certificateRef: string | null;
  certificateUrl: string | null;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
}

interface ExperienceFormState {
  id?: string;
  title: string;
  organization: string;
  type: string;
  startDate: string;
  endDate: string;
  description: string;
  certificateRef: string;
  certificateUrl: string;
  status: "DRAFT" | "PUBLISHED";
}

const EMPTY_FORM: ExperienceFormState = {
  title: "",
  organization: "",
  type: "Internship",
  startDate: "",
  endDate: "",
  description: "",
  certificateRef: "",
  certificateUrl: "",
  status: "PUBLISHED",
};

export function ExperienceManager({
  initialItems,
  initialTrashed,
  dbAvailable,
}: {
  initialItems: AdminExperienceItem[];
  initialTrashed: TrashedItemSummary[];
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [pendingOrder, setPendingOrder] = React.useState<string[] | null>(null);
  const [mode, setMode] = React.useState<"table" | "reorder" | "form">("table");
  const [form, setForm] = React.useState<ExperienceFormState>(EMPTY_FORM);
  const [isDirty, setIsDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] =
    React.useState<AdminExperienceItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const items = React.useMemo(() => {
    if (!pendingOrder || pendingOrder.length !== initialItems.length) {
      return initialItems;
    }
    const byId = new Map(initialItems.map((item) => [item.id, item]));
    const mapped = pendingOrder
      .map((id) => byId.get(id))
      .filter((item): item is AdminExperienceItem => Boolean(item));
    return mapped.length === initialItems.length ? mapped : initialItems;
  }, [initialItems, pendingOrder]);

  useUnsavedChangesWarning(mode === "form" && isDirty);

  const openEdit = (item: AdminExperienceItem) => {
    setForm({
      id: item.id,
      title: item.title,
      organization: item.organization,
      type: item.type,
      startDate: item.startDate,
      endDate: item.endDate ?? "",
      description: item.description,
      certificateRef: item.certificateRef ?? "",
      certificateUrl: item.certificateUrl ?? "",
      status: item.status,
    });
    setIsDirty(false);
    setMode("form");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const csrf = getClientCsrfToken();
      const payload = {
        title: form.title,
        organization: form.organization,
        type: form.type,
        startDate: form.startDate,
        endDate: form.endDate || null,
        description: form.description,
        certificateRef: form.certificateRef || null,
        certificateUrl: form.certificateUrl,
        status: form.status,
      };
      if (form.id) {
        await updateExperience(form.id, payload, csrf);
        toast({ title: "Experience updated", variant: "success" });
      } else {
        await createExperience(payload, csrf);
        toast({ title: "Experience added", variant: "success" });
      }
      setIsDirty(false);
      setMode("table");
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not save item",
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
      await reorderExperiences(nextIds, getClientCsrfToken());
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
      await softDeleteExperience(deleteTarget.id, getClientCsrfToken());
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
      await restoreExperience(id, getClientCsrfToken());
      toast({ title: "Restored", variant: "success" });
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  };

  const columns = React.useMemo<AdminColumnDef<AdminExperienceItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Role / Program",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-foreground">{row.original.title}</p>
            <p className="text-xs text-muted">{row.original.organization}</p>
          </div>
        ),
      },
      {
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => <Badge variant="outline">{row.original.type}</Badge>,
      },
      {
        id: "dates",
        header: "Dates",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted">
            {row.original.startDate}
            {row.original.endDate ? ` — ${row.original.endDate}` : ""}
          </span>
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
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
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
            Experience & Training
          </h1>
          <p className="mt-1 text-sm text-muted">
            Internships, training cohorts, and certificate references displayed in the timeline.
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
                Add entry
              </Button>
            </>
          )}
        </div>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Experience changes require PostgreSQL.
        </div>
      )}

      {mode === "table" && (
        <>
          <DataTable
            data={items}
            columns={columns}
            searchPlaceholder="Filter experience & training..."
            renderMobileCard={(item) => (
              <div className="surface-card space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-foreground">
                      {item.title}
                    </h2>
                    <p className="text-xs text-muted">{item.organization}</p>
                  </div>
                  <Badge variant={item.status === "PUBLISHED" ? "accent" : "outline"}>
                    {item.status}
                  </Badge>
                </div>
                <p className="font-mono text-xs text-muted">
                  {item.startDate}
                  {item.endDate ? ` — ${item.endDate}` : ""}
                </p>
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
          items={items}
          onReorder={handleReorder}
          renderItem={(item) => (
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-foreground">{item.title}</p>
                <p className="text-xs text-muted">{item.organization}</p>
              </div>
              <Badge variant="outline">{item.type}</Badge>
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
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, title: e.target.value }));
                }}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Organization *
              </label>
              <input
                required
                value={form.organization}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, organization: e.target.value }));
                }}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Type *
              </label>
              <select
                value={form.type}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, type: e.target.value }));
                }}
                className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="Internship">Internship</option>
                <option value="Training">Training</option>
                <option value="Work">Work</option>
                <option value="Education">Education</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Start date *
              </label>
              <input
                required
                value={form.startDate}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, startDate: e.target.value }));
                }}
                placeholder="Sep 2026"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                End date
              </label>
              <input
                value={form.endDate}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, endDate: e.target.value }));
                }}
                placeholder="Present"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Status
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
                className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Description *
            </label>
            <textarea
              required
              rows={4}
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
                Certificate ID / Reference
              </label>
              <input
                value={form.certificateRef}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, certificateRef: e.target.value }));
                }}
                placeholder="BSERC-2026-AI-0344"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 font-mono text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
                Certificate URL
              </label>
              <input
                value={form.certificateUrl}
                onChange={(e) => {
                  setIsDirty(true);
                  setForm((p) => ({ ...p, certificateUrl: e.target.value }));
                }}
                placeholder="https://..."
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
              />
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
              {saving ? "Saving..." : form.id ? "Save changes" : "Add entry"}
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
        description="It will be hidden from the public timeline and recoverable for 30 days."
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
