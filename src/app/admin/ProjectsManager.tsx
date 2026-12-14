"use client";

import React, { useState, useEffect } from "react";
import {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
} from "@/lib/actions/projects";

type Project = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  longDescription: string;
  techTags: string[];
  liveUrl: string | null;
  githubUrl: string | null;
  startDate: string | null;
  featured: boolean;
  status: "DRAFT" | "PUBLISHED";
};

export default function ProjectsManager() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSlideOpen, setIsSlideOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    summary: "",
    longDescription: "",
    techTags: "",
    liveUrl: "",
    githubUrl: "",
    startDate: new Date().getFullYear().toString(),
    featured: false,
    status: "PUBLISHED" as "DRAFT" | "PUBLISHED",
  });

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const data = await getProjects();
      setProjects(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getProjects()
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openDrawer = (p?: Project) => {
    if (p) {
      setEditId(p.id);
      setFormData({
        title: p.title,
        slug: p.slug,
        summary: p.summary,
        longDescription: p.longDescription,
        techTags: p.techTags.join(", "),
        liveUrl: p.liveUrl || "",
        githubUrl: p.githubUrl || "",
        startDate: p.startDate || "",
        featured: p.featured,
        status: p.status,
      });
    } else {
      setEditId(null);
      setFormData({
        title: "",
        slug: "",
        summary: "",
        longDescription: "",
        techTags: "",
        liveUrl: "",
        githubUrl: "",
        startDate: new Date().getFullYear().toString(),
        featured: false,
        status: "PUBLISHED",
      });
    }
    setIsSlideOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const slug =
      formData.slug.trim() ||
      formData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");

    const payload = {
      title: formData.title,
      slug,
      summary: formData.summary,
      longDescription: formData.longDescription || formData.summary,
      techTags: formData.techTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      liveUrl: formData.liveUrl || undefined,
      githubUrl: formData.githubUrl || undefined,
      startDate: formData.startDate || undefined,
      featured: formData.featured,
      status: formData.status,
    };

    try {
      if (editId) {
        await updateProject(editId, payload);
      } else {
        await createProject(payload);
      }
      setIsSlideOpen(false);
      fetchProjects();
    } catch {
      alert("Failed to save project");
    }
    setIsSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this project?")) return;
    try {
      await deleteProject(id);
      fetchProjects();
    } catch {
      alert("Failed to delete project");
    }
  };

  return (
    <div className="relative space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Projects</h2>
          <p className="mt-1 text-sm text-muted">Manage portfolio projects.</p>
        </div>
        <button
          type="button"
          onClick={() => openDrawer()}
          className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground cursor-pointer"
        >
          + New Project
        </button>
      </div>

      {loading ? (
        <div className="text-sm text-muted">Loading projects...</div>
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Title</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {projects.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-muted">
                    No projects found.
                  </td>
                </tr>
              ) : (
                projects.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-4 font-medium text-foreground">
                      {p.title}
                    </td>
                    <td className="px-5 py-4 text-xs text-muted">
                      {p.status}
                      {p.featured ? " · Featured" : ""}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openDrawer(p)}
                        className="mr-4 text-primary hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="text-danger hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {isSlideOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60"
            onClick={() => setIsSlideOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h3 className="text-lg font-bold text-foreground">
                {editId ? "Edit Project" : "New Project"}
              </h3>
              <button
                type="button"
                onClick={() => setIsSlideOpen(false)}
                className="text-xl text-muted hover:text-foreground cursor-pointer"
              >
                &times;
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="mt-4 flex-1 space-y-4 overflow-y-auto"
            >
              <input
                required
                placeholder="Title"
                value={formData.title}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, title: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              />
              <input
                required
                placeholder="One-line summary"
                value={formData.summary}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, summary: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              />
              <textarea
                rows={4}
                placeholder="Long description (Markdown)"
                value={formData.longDescription}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, longDescription: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              />
              <input
                placeholder="Tech tags (comma separated)"
                value={formData.techTags}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, techTags: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              />
              <input
                placeholder="Live URL"
                value={formData.liveUrl}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, liveUrl: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              />
              <input
                placeholder="GitHub URL"
                value={formData.githubUrl}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, githubUrl: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              />
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={formData.featured}
                  onChange={(e) =>
                    setFormData((s) => ({ ...s, featured: e.target.checked }))
                  }
                />
                Featured project
              </label>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground cursor-pointer"
              >
                {isSubmitting ? "Saving..." : "Save Project"}
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
