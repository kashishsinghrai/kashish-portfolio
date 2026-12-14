"use client";

import React, { useState, useEffect } from "react";
import { checkAuthAction, logoutAction } from "@/lib/actions/auth";

import AboutManager from "./AboutManager";
import ProjectsManager from "./ProjectsManager";
import PostsManager from "./PostsManager";
import NotesManager from "./NotesManager";

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<
    "overview" | "about" | "projects" | "posts" | "notes"
  >("overview");

  useEffect(() => {
    checkAuthAction().then(setIsAuthenticated).catch(() => setIsAuthenticated(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };

      if (res.ok && data.success) {
        setIsAuthenticated(true);
        setPassword("");
      } else {
        setError(data.error || "Invalid credentials.");
      }
    } catch {
      setError("Authentication request failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutAction();
    setIsAuthenticated(false);
  };

  if (isAuthenticated === null) {
    return (
      <div className="flex h-[70vh] items-center justify-center text-sm text-muted">
        Checking session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-[75vh] flex-col items-center justify-center">
        <div className="surface-card w-full max-w-md p-8">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <span className="font-mono text-lg font-bold">KS</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Admin Sign In
            </h1>
            <p className="mt-2 text-sm text-muted">
              Sign in with your administrator credentials.
            </p>
          </div>

          {error && (
            <div className="mb-6 rounded-xl border border-danger/30 bg-danger/10 p-3 text-center text-sm font-medium text-danger">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-border bg-elevated px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                placeholder="kashishsingh.tech@gmail.com"
              />
            </div>
            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-border bg-elevated px-4 py-3 text-sm text-foreground focus:border-primary focus:outline-none"
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-2 h-11 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: "overview", label: "Dashboard" },
    { id: "about", label: "Profile" },
    { id: "projects", label: "Projects" },
    { id: "posts", label: "Posts" },
    { id: "notes", label: "Notes" },
  ] as const;

  return (
    <div className="flex flex-col gap-8 md:flex-row">
      <aside className="w-full shrink-0 space-y-6 md:w-60">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Portfolio CMS
          </h1>
          <p className="mt-1 text-xs text-muted">Authenticated session</p>
        </div>

        <nav className="flex flex-wrap gap-1.5 md:flex-col">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`rounded-xl px-4 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                activeTab === item.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted hover:bg-elevated hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full rounded-xl border border-danger/30 px-4 py-2.5 text-left text-sm font-medium text-danger transition-colors hover:bg-danger/10 cursor-pointer"
        >
          Sign out
        </button>
      </aside>

      <div className="min-w-0 flex-1 pb-16">
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {navItems
              .filter((i) => i.id !== "overview")
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="surface-card p-6 text-left cursor-pointer"
                >
                  <h2 className="flex items-center justify-between text-lg font-bold text-foreground">
                    {item.label} <span aria-hidden="true">&rarr;</span>
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Manage {item.label.toLowerCase()} content.
                  </p>
                </button>
              ))}
          </div>
        )}

        {activeTab === "about" && <AboutManager />}
        {activeTab === "projects" && <ProjectsManager />}
        {activeTab === "posts" && <PostsManager />}
        {activeTab === "notes" && <NotesManager />}
      </div>
    </div>
  );
}
