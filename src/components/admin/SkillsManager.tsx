"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, ArrowUpDown } from "lucide-react";
import {
  createSkill,
  createSkillCategory,
  reorderSkillCategories,
  reorderSkills,
  restoreSkill,
  restoreSkillCategory,
  softDeleteSkill,
  softDeleteSkillCategory,
  updateSkill,
  updateSkillCategory,
} from "@/lib/actions/skills";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { toSlug } from "@/lib/slugify";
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

export interface AdminSkillItem {
  id: string;
  categoryId: string;
  name: string;
  level: "CORE" | "COMFORTABLE" | "LEARNING";
  icon: string | null;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
}

export interface AdminSkillCategory {
  id: string;
  name: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  sortOrder: number;
  skills: AdminSkillItem[];
}

export function SkillsManager({
  initialCategories,
  initialTrashedCategories,
  initialTrashedSkills,
  dbAvailable,
}: {
  initialCategories: AdminSkillCategory[];
  initialTrashedCategories: TrashedItemSummary[];
  initialTrashedSkills: TrashedItemSummary[];
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [catOrderOverride, setCatOrderOverride] = React.useState<string[] | null>(
    null,
  );
  const [skillOrderOverride, setSkillOrderOverride] = React.useState<
    Record<string, string[]>
  >({});
  const [catForm, setCatForm] = React.useState<{
    open: boolean;
    id?: string;
    name: string;
    slug: string;
    status: "DRAFT" | "PUBLISHED";
  }>({ open: false, name: "", slug: "", status: "PUBLISHED" });

  const [skillForm, setSkillForm] = React.useState<{
    open: boolean;
    id?: string;
    categoryId: string;
    name: string;
    level: "CORE" | "COMFORTABLE" | "LEARNING";
    icon: string;
    status: "DRAFT" | "PUBLISHED";
  }>({
    open: false,
    categoryId: initialCategories[0]?.id ?? "",
    name: "",
    level: "CORE",
    icon: "",
    status: "PUBLISHED",
  });

  const [reorderCatMode, setReorderCatMode] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{
    kind: "category" | "skill";
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const categories = React.useMemo(() => {
    const orderedCats = (() => {
      if (!catOrderOverride || catOrderOverride.length !== initialCategories.length) {
        return initialCategories;
      }
      const byId = new Map(initialCategories.map((c) => [c.id, c]));
      const mapped = catOrderOverride
        .map((id) => byId.get(id))
        .filter((c): c is AdminSkillCategory => Boolean(c));
      return mapped.length === initialCategories.length ? mapped : initialCategories;
    })();

    return orderedCats.map((cat) => {
      const ids = skillOrderOverride[cat.id];
      if (!ids || ids.length !== cat.skills.length) return cat;
      const byId = new Map(cat.skills.map((s) => [s.id, s]));
      const mapped = ids
        .map((id) => byId.get(id))
        .filter((s): s is AdminSkillItem => Boolean(s));
      return mapped.length === cat.skills.length
        ? { ...cat, skills: mapped }
        : cat;
    });
  }, [initialCategories, catOrderOverride, skillOrderOverride]);

  useUnsavedChangesWarning(catForm.open || skillForm.open);

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const csrf = getClientCsrfToken();
      const payload = {
        name: catForm.name,
        slug: catForm.slug || toSlug(catForm.name),
        status: catForm.status,
      };
      if (catForm.id) {
        await updateSkillCategory(catForm.id, payload, csrf);
        toast({ title: "Category updated", variant: "success" });
      } else {
        await createSkillCategory(payload, csrf);
        toast({ title: "Category created", variant: "success" });
      }
      setCatForm({ open: false, name: "", slug: "", status: "PUBLISHED" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not save category",
        description: err instanceof Error ? err.message : "Validation error.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const csrf = getClientCsrfToken();
      const payload = {
        categoryId: skillForm.categoryId,
        name: skillForm.name,
        level: skillForm.level,
        icon: skillForm.icon || null,
        status: skillForm.status,
      };
      if (skillForm.id) {
        await updateSkill(skillForm.id, payload, csrf);
        toast({ title: "Skill updated", variant: "success" });
      } else {
        await createSkill(payload, csrf);
        toast({ title: "Skill added", variant: "success" });
      }
      setSkillForm({
        open: false,
        categoryId: categories[0]?.id ?? "",
        name: "",
        level: "CORE",
        icon: "",
        status: "PUBLISHED",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not save skill",
        description: err instanceof Error ? err.message : "Validation error.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReorderCategories = async (nextIds: string[]) => {
    setCatOrderOverride(nextIds);
    try {
      await reorderSkillCategories(nextIds, getClientCsrfToken());
      toast({ title: "Category order saved", variant: "success" });
      router.refresh();
    } catch {
      toast({ title: "Failed to reorder categories", variant: "error" });
    }
  };

  const handleReorderSkillsInCategory = async (
    categoryId: string,
    nextIds: string[],
  ) => {
    setSkillOrderOverride((prev) => ({ ...prev, [categoryId]: nextIds }));
    try {
      await reorderSkills(nextIds, getClientCsrfToken());
      toast({ title: "Skill order saved", variant: "success" });
      router.refresh();
    } catch {
      toast({ title: "Failed to reorder skills", variant: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const csrf = getClientCsrfToken();
      if (deleteTarget.kind === "category") {
        await softDeleteSkillCategory(deleteTarget.id, csrf);
      } else {
        await softDeleteSkill(deleteTarget.id, csrf);
      }
      toast({
        title: "Moved to trash",
        description: `"${deleteTarget.name}" can be restored for 30 days.`,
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

  const handleRestoreCategory = async (id: string) => {
    setRestoringId(id);
    try {
      await restoreSkillCategory(id, getClientCsrfToken());
      toast({ title: "Category restored", variant: "success" });
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  };

  const handleRestoreSkill = async (id: string) => {
    setRestoringId(id);
    try {
      await restoreSkill(id, getClientCsrfToken());
      toast({ title: "Skill restored", variant: "success" });
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Skills & Categories
          </h1>
          <p className="mt-1 text-sm text-muted">
            Organize grouped skills with Core, Comfortable, or Learning levels.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={reorderCatMode ? "primary" : "secondary"}
            disabled={categories.length < 2 || !dbAvailable}
            onClick={() => setReorderCatMode((v) => !v)}
          >
            <ArrowUpDown className="h-4 w-4" />
            {reorderCatMode ? "Done reordering categories" : "Reorder categories"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!dbAvailable}
            onClick={() =>
              setCatForm({ open: true, name: "", slug: "", status: "PUBLISHED" })
            }
          >
            <Plus className="h-4 w-4" />
            New Category
          </Button>
          <Button
            type="button"
            disabled={!dbAvailable || categories.length === 0}
            onClick={() =>
              setSkillForm({
                open: true,
                categoryId: categories[0]?.id ?? "",
                name: "",
                level: "CORE",
                icon: "",
                status: "PUBLISHED",
              })
            }
          >
            <Plus className="h-4 w-4" />
            New Skill
          </Button>
        </div>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Skill changes require PostgreSQL.
        </div>
      )}

      {catForm.open && (
        <form onSubmit={handleSaveCategory} className="surface-card space-y-4 p-5">
          <h2 className="font-display text-lg font-bold text-foreground">
            {catForm.id ? "Edit category" : "New skill category"}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input
              required
              value={catForm.name}
              onChange={(e) =>
                setCatForm((p) => ({
                  ...p,
                  name: e.target.value,
                  slug: p.id ? p.slug : toSlug(e.target.value),
                }))
              }
              placeholder="Category name (e.g. Backend)"
              className="h-11 rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
            <input
              required
              pattern="^[a-z0-9-]+$"
              value={catForm.slug}
              onChange={(e) =>
                setCatForm((p) => ({ ...p, slug: e.target.value }))
              }
              placeholder="backend"
              className="h-11 rounded-xl border border-border bg-elevated/60 px-4 font-mono text-sm text-foreground"
            />
            <select
              value={catForm.status}
              onChange={(e) =>
                setCatForm((p) => ({
                  ...p,
                  status: e.target.value as "DRAFT" | "PUBLISHED",
                }))
              }
              className="h-11 rounded-xl border border-border bg-surface px-4 text-sm text-foreground"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save category"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                setCatForm({ open: false, name: "", slug: "", status: "PUBLISHED" })
              }
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {skillForm.open && (
        <form onSubmit={handleSaveSkill} className="surface-card space-y-4 p-5">
          <h2 className="font-display text-lg font-bold text-foreground">
            {skillForm.id ? "Edit skill" : "Add skill"}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <select
              required
              value={skillForm.categoryId}
              onChange={(e) =>
                setSkillForm((p) => ({ ...p, categoryId: e.target.value }))
              }
              className="h-11 rounded-xl border border-border bg-surface px-4 text-sm text-foreground"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <input
              required
              value={skillForm.name}
              onChange={(e) =>
                setSkillForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="Skill name (e.g. TypeScript)"
              className="h-11 rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />

            <select
              value={skillForm.level}
              onChange={(e) =>
                setSkillForm((p) => ({
                  ...p,
                  level: e.target.value as "CORE" | "COMFORTABLE" | "LEARNING",
                }))
              }
              className="h-11 rounded-xl border border-border bg-surface px-4 text-sm text-foreground"
            >
              <option value="CORE">CORE</option>
              <option value="COMFORTABLE">COMFORTABLE</option>
              <option value="LEARNING">LEARNING</option>
            </select>

            <select
              value={skillForm.status}
              onChange={(e) =>
                setSkillForm((p) => ({
                  ...p,
                  status: e.target.value as "DRAFT" | "PUBLISHED",
                }))
              }
              className="h-11 rounded-xl border border-border bg-surface px-4 text-sm text-foreground"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save skill"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                setSkillForm((p) => ({ ...p, open: false, id: undefined }))
              }
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {reorderCatMode ? (
        <SortableList
          items={categories}
          onReorder={handleReorderCategories}
          renderItem={(cat) => (
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">{cat.name}</span>
              <span className="text-xs text-muted">
                {cat.skills.length} skills
              </span>
            </div>
          )}
        />
      ) : (
        <div className="space-y-5">
          {categories.map((cat) => (
            <section key={cat.id} className="surface-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {cat.name}
                  </h2>
                  <Badge variant={cat.status === "PUBLISHED" ? "accent" : "outline"}>
                    {cat.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setSkillForm({
                        open: true,
                        categoryId: cat.id,
                        name: "",
                        level: "CORE",
                        icon: "",
                        status: "PUBLISHED",
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add skill
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Edit ${cat.name}`}
                    onClick={() =>
                      setCatForm({
                        open: true,
                        id: cat.id,
                        name: cat.name,
                        slug: cat.slug,
                        status: cat.status,
                      })
                    }
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${cat.name}`}
                    className="text-danger hover:bg-danger/10"
                    onClick={() =>
                      setDeleteTarget({
                        kind: "category",
                        id: cat.id,
                        name: cat.name,
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {cat.skills.length === 0 ? (
                <p className="text-sm text-muted">No skills in this category yet.</p>
              ) : (
                <SortableList
                  items={cat.skills}
                  onReorder={(ids) => handleReorderSkillsInCategory(cat.id, ids)}
                  renderItem={(skill) => (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">
                          {skill.name}
                        </span>
                        <Badge variant="outline">{skill.level}</Badge>
                        {skill.status === "DRAFT" && (
                          <Badge variant="outline">DRAFT</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit ${skill.name}`}
                          onClick={() =>
                            setSkillForm({
                              open: true,
                              id: skill.id,
                              categoryId: skill.categoryId,
                              name: skill.name,
                              level: skill.level,
                              icon: skill.icon ?? "",
                              status: skill.status,
                            })
                          }
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete ${skill.name}`}
                          className="text-danger hover:bg-danger/10"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "skill",
                              id: skill.id,
                              name: skill.name,
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                />
              )}
            </section>
          ))}
        </div>
      )}

      <TrashSection
        title="Deleted skill categories (30-day restore window)"
        items={initialTrashedCategories}
        restoringId={restoringId}
        onRestore={handleRestoreCategory}
      />

      <TrashSection
        title="Deleted skills (30-day restore window)"
        items={initialTrashedSkills}
        restoringId={restoringId}
        onRestore={handleRestoreSkill}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Move "${deleteTarget?.name ?? ""}" to trash?`}
        description="You can restore deleted categories and skills from Trash for 30 days."
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
