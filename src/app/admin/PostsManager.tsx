"use client";

import React, { useState, useEffect } from "react";
import {
  getPosts,
  createPost,
  updatePost,
  deletePost,
} from "@/lib/actions/posts";

type PostItem = {
  id: string;
  title: string;
  slug: string;
  content: string;
  status: "DRAFT" | "PUBLISHED";
  readTime: number;
  createdAt: Date;
};

export default function PostsManager() {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSlideOpen, setIsSlideOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    status: "PUBLISHED" as "DRAFT" | "PUBLISHED",
    readTime: "5",
  });

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const data = await getPosts(true);
      setPosts(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getPosts(true)
      .then((data) => {
        if (active) setPosts(data);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openDrawer = (post?: PostItem) => {
    if (post) {
      setEditId(post.id);
      setFormData({
        title: post.title,
        content: post.content,
        status: post.status,
        readTime: post.readTime.toString(),
      });
    } else {
      setEditId(null);
      setFormData({ title: "", content: "", status: "PUBLISHED", readTime: "5" });
    }
    setIsSlideOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const slug = formData.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
    const payload = {
      title: formData.title,
      slug,
      content: formData.content,
      status: formData.status,
      readTime: parseInt(formData.readTime, 10) || 5,
    };

    try {
      if (editId) {
        await updatePost(editId, payload);
      } else {
        await createPost(payload);
      }
      setIsSlideOpen(false);
      fetchPosts();
    } catch {
      alert("Failed to save post");
    }
    setIsSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this post?")) return;
    try {
      await deletePost(id);
      fetchPosts();
    } catch {
      alert("Failed to delete post");
    }
  };

  return (
    <div className="relative space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Blog Posts</h2>
          <p className="mt-1 text-sm text-muted">
            Manage technical posts and drafts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openDrawer()}
          className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground cursor-pointer"
        >
          + New Post
        </button>
      </div>

      {loading ? (
        <div className="text-sm text-muted">Loading posts...</div>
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
              {posts.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-muted">
                    No posts found.
                  </td>
                </tr>
              ) : (
                posts.map((post) => (
                  <tr key={post.id}>
                    <td className="px-5 py-4 font-medium text-foreground">
                      {post.title}
                    </td>
                    <td className="px-5 py-4 text-xs text-muted">
                      {post.status}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openDrawer(post)}
                        className="mr-4 text-primary hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(post.id)}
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
                {editId ? "Edit Post" : "New Post"}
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
                placeholder="Post title"
                value={formData.title}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, title: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              />
              <textarea
                required
                rows={10}
                placeholder="Markdown content"
                value={formData.content}
                onChange={(e) =>
                  setFormData((s) => ({ ...s, content: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 font-mono text-sm text-foreground"
              />
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData((s) => ({
                    ...s,
                    status: e.target.value as "DRAFT" | "PUBLISHED",
                  }))
                }
                className="w-full rounded-xl border border-border bg-elevated p-3 text-sm text-foreground"
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground cursor-pointer"
              >
                {isSubmitting ? "Saving..." : "Save Post"}
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
