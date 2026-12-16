"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, Save, Upload, X } from "lucide-react";
import type { ResumeMediaOption } from "@/lib/actions/media";
import {
  setActiveResumeAction,
  updateSettingsAction,
} from "@/lib/actions/settings";
import { getClientCsrfToken } from "@/lib/client-csrf";
import {
  isPdfFile,
  MAX_CLIENT_UPLOAD_BYTES,
  uploadMediaAsset,
} from "@/lib/client-upload";
import { isValidUploadedResumeUrl } from "@/lib/public-filters";
import { useUnsavedChangesWarning } from "@/lib/hooks/useUnsavedChanges";
import { formatBytes } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { MarkdownEditor } from "@/components/admin/MarkdownEditor";

export interface AdminSettingsState {
  siteTitle: string;
  siteDescription: string;
  heroChipText: string;
  showOpenToWork: boolean;
  heroHeading: string;
  heroSubheading: string;
  aboutBio: string;
  aboutFocus: string[];
  avatarUrl: string;
  resumeUrl: string;
  resumeFilename: string;
  contactEmail: string;
  githubUrl: string;
  linkedinUrl: string;
  siteUrl: string;
  navojitTitle: string;
  navojitText: string;
  footerText: string;
  defaultTheme: "dark" | "light" | "system";
  showProjectsNav: boolean;
  showAboutNav: boolean;
  showResumeNav: boolean;
  showContactNav: boolean;
  showBlogNav: boolean;
}

export function SettingsManager({
  initialSettings,
  initialPdfMedia = [],
  dbAvailable,
}: {
  initialSettings: AdminSettingsState;
  initialPdfMedia?: ResumeMediaOption[];
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [form, setForm] = React.useState(initialSettings);
  const [pdfOptions, setPdfOptions] =
    React.useState<ResumeMediaOption[]>(initialPdfMedia);
  const [uploadingResume, setUploadingResume] = React.useState(false);
  const [publishingResume, setPublishingResume] = React.useState(false);
  const resumeInputRef = React.useRef<HTMLInputElement>(null);
  const [focusInput, setFocusInput] = React.useState(
    initialSettings.aboutFocus.join("\n"),
  );
  const [isDirty, setIsDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  useUnsavedChangesWarning(isDirty);

  const update = <K extends keyof AdminSettingsState>(
    key: K,
    value: AdminSettingsState[K],
  ) => {
    setIsDirty(true);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handlePublishResumeUrl = async (urlToPublish = form.resumeUrl) => {
    setPublishingResume(true);
    try {
      await setActiveResumeAction(urlToPublish, getClientCsrfToken());
      setForm((prev) => ({ ...prev, resumeUrl: urlToPublish }));
      toast({
        title: urlToPublish ? "Resume published" : "Resume link cleared",
        description: urlToPublish
          ? "Updated /resume and homepage immediately."
          : "Removed active resume link from public routes.",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not update resume link",
        description: err instanceof Error ? err.message : "Invalid PDF URL.",
        variant: "error",
      });
    } finally {
      setPublishingResume(false);
    }
  };

  const handleResumeUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!isPdfFile(file)) {
      toast({
        title: "Invalid file type",
        description: "Please select a .pdf file for your resume.",
        variant: "error",
      });
      return;
    }

    if (file.size <= 0 || file.size > MAX_CLIENT_UPLOAD_BYTES) {
      toast({
        title: "File too large",
        description: "Resume PDF must be 5 MB or smaller.",
        variant: "error",
      });
      return;
    }

    setUploadingResume(true);
    try {
      const uploaded = await uploadMediaAsset(
        file,
        `Resume PDF (${file.name.slice(0, 180)})`,
      );
      await setActiveResumeAction(uploaded.url, getClientCsrfToken());
      setPdfOptions((prev) => [
        {
          id: uploaded.id,
          filename: uploaded.filename,
          url: uploaded.url,
          sizeBytes: uploaded.sizeBytes,
          provider: uploaded.provider,
          createdAt: uploaded.createdAt,
        },
        ...prev.filter((item) => item.url !== uploaded.url),
      ]);
      setForm((prev) => ({ ...prev, resumeUrl: uploaded.url }));
      toast({
        title: "Resume PDF uploaded & published",
        description: "It is now live on /resume and the homepage.",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Upload failed",
        description:
          err instanceof Error ? err.message : "Could not upload resume PDF.",
        variant: "error",
      });
    } finally {
      setUploadingResume(false);
    }
  };

  const selectedPdfUrl = pdfOptions.some((item) => item.url === form.resumeUrl)
    ? form.resumeUrl
    : "";
  const resumeLinked = isValidUploadedResumeUrl(form.resumeUrl);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettingsAction(
        {
          ...form,
          aboutFocus: focusInput
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        },
        getClientCsrfToken(),
      );
      setIsDirty(false);
      toast({
        title: "Settings updated",
        description: "All public routes revalidated.",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not save settings",
        description: err instanceof Error ? err.message : "Validation error.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Site Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Control hero copy, availability badge, bio, resume PDF URL, navigation toggles, and SEO defaults.
          </p>
        </div>

        <Button type="submit" disabled={saving || !dbAvailable}>
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save settings"}
        </Button>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Showing snapshot defaults; edits require PostgreSQL.
        </div>
      )}

      {/* Hero & Availability */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-foreground">
          Hero & Availability
        </h2>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={form.showOpenToWork}
            onChange={(e) => update("showOpenToWork", e.target.checked)}
            className="h-4 w-4 rounded accent-primary"
          />
          Show availability chip on home hero
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Availability chip text
            </label>
            <input
              required
              value={form.heroChipText}
              onChange={(e) => update("heroChipText", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Hero heading
            </label>
            <input
              required
              value={form.heroHeading}
              onChange={(e) => update("heroHeading", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
            Hero subheading
          </label>
          <textarea
            required
            rows={3}
            value={form.heroSubheading}
            onChange={(e) => update("heroSubheading", e.target.value)}
            className="w-full rounded-xl border border-border bg-elevated/60 p-4 text-sm text-foreground"
          />
        </div>
      </section>

      {/* About & Navojit */}
      <section className="surface-card space-y-5 p-6">
        <h2 className="font-display text-lg font-bold text-foreground">
          About & Navojit Technologies
        </h2>

        <MarkdownEditor
          label="About bio (Markdown)"
          required
          rows={6}
          value={form.aboutBio}
          onChange={(val) => update("aboutBio", val)}
        />

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
            Currently learning items (one per line)
          </label>
          <textarea
            rows={4}
            value={focusInput}
            onChange={(e) => {
              setIsDirty(true);
              setFocusInput(e.target.value);
            }}
            className="w-full rounded-xl border border-border bg-elevated/60 p-4 text-sm text-foreground"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Navojit card title
            </label>
            <input
              required
              value={form.navojitTitle}
              onChange={(e) => update("navojitTitle", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Avatar URL (from Media or /me.jpg)
            </label>
            <input
              value={form.avatarUrl}
              onChange={(e) => update("avatarUrl", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
            Navojit Technologies copy
          </label>
          <textarea
            required
            rows={3}
            value={form.navojitText}
            onChange={(e) => update("navojitText", e.target.value)}
            className="w-full rounded-xl border border-border bg-elevated/60 p-4 text-sm text-foreground"
          />
        </div>
      </section>

      {/* Contact, Links & Resume */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-foreground">
          Links, Contact & Resume PDF
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Contact email
            </label>
            <input
              required
              type="email"
              value={form.contactEmail}
              onChange={(e) => update("contactEmail", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Canonical site URL
            </label>
            <input
              required
              value={form.siteUrl}
              onChange={(e) => update("siteUrl", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              GitHub URL
            </label>
            <input
              required
              value={form.githubUrl}
              onChange={(e) => update("githubUrl", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              LinkedIn URL
            </label>
            <input
              required
              value={form.linkedinUrl}
              onChange={(e) => update("linkedinUrl", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
          <div className="md:col-span-2 rounded-xl border border-border bg-elevated/30 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold text-foreground">
                  Resume PDF upload &amp; library picker
                </span>
              </div>
              <Badge variant={resumeLinked ? "accent" : "outline"}>
                {resumeLinked ? "Linked" : "Not linked"}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <input
                  ref={resumeInputRef}
                  id="resume-pdf-upload"
                  type="file"
                  accept="application/pdf,.pdf"
                  aria-label="Upload Resume PDF"
                  disabled={uploadingResume || !dbAvailable}
                  onChange={handleResumeUpload}
                  className="sr-only"
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full justify-center min-h-11"
                  disabled={uploadingResume || !dbAvailable}
                  onClick={() => resumeInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" />
                  {uploadingResume
                    ? "Uploading PDF..."
                    : "Upload new Resume PDF (max 5 MB)"}
                </Button>
              </div>

              <div>
                <select
                  aria-label="Choose uploaded PDF from Media library"
                  value={selectedPdfUrl}
                  disabled={!dbAvailable || pdfOptions.length === 0}
                  onChange={(e) => {
                    if (e.target.value) {
                      update("resumeUrl", e.target.value);
                    }
                  }}
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value="">
                    {pdfOptions.length > 0
                      ? `Choose uploaded PDF (${pdfOptions.length})...`
                      : "No uploaded PDFs in Media yet"}
                  </option>
                  {pdfOptions.map((item) => (
                    <option key={item.id} value={item.url}>
                      {item.filename} ({formatBytes(item.sizeBytes)} &middot;{" "}
                      {item.provider})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {resumeLinked && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <a
                  href={form.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Preview linked PDF
                </a>
                <button
                  type="button"
                  disabled={publishingResume || !dbAvailable}
                  onClick={() => handlePublishResumeUrl(form.resumeUrl)}
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline cursor-pointer disabled:opacity-50"
                >
                  {publishingResume ? "Publishing..." : "Publish PDF now"}
                </button>
                <button
                  type="button"
                  onClick={() => update("resumeUrl", "")}
                  className="inline-flex items-center gap-1 font-medium text-muted hover:text-danger cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear resume link
                </button>
              </div>
            )}

            {isDirty && (
              <p className="text-xs font-medium text-accent">
                You have unsaved changes. Click Save settings to publish updates.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="resume-pdf-url"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Resume PDF URL (auto-filled on upload/pick, or paste URL)
            </label>
            <input
              id="resume-pdf-url"
              value={form.resumeUrl}
              onChange={(e) => update("resumeUrl", e.target.value)}
              placeholder="https://... or /uploads/..."
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
          <div>
            <label
              htmlFor="resume-download-filename"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Download filename (.pdf)
            </label>
            <input
              id="resume-download-filename"
              required
              value={form.resumeFilename}
              onChange={(e) => update("resumeFilename", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 font-mono text-sm text-foreground"
            />
          </div>
        </div>
      </section>

      {/* SEO, Theme & Navigation */}
      <section className="surface-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-foreground">
          SEO Defaults, Theme & Navigation
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Default site title
            </label>
            <input
              required
              value={form.siteTitle}
              onChange={(e) => update("siteTitle", e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Default color theme
            </label>
            <select
              value={form.defaultTheme}
              onChange={(e) =>
                update(
                  "defaultTheme",
                  e.target.value as "dark" | "light" | "system",
                )
              }
              className="h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground"
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
              <option value="system">System</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
            Default SEO meta description
          </label>
          <textarea
            required
            rows={2}
            value={form.siteDescription}
            onChange={(e) => update("siteDescription", e.target.value)}
            className="w-full rounded-xl border border-border bg-elevated/60 p-4 text-sm text-foreground"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
            Footer text
          </label>
          <input
            required
            value={form.footerText}
            onChange={(e) => update("footerText", e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-5">
          {(
            [
              ["showProjectsNav", "Projects nav"],
              ["showAboutNav", "About nav"],
              ["showBlogNav", "Blog nav"],
              ["showResumeNav", "Resume nav"],
              ["showContactNav", "Contact nav"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground"
            >
              <input
                type="checkbox"
                checked={form[key]}
                onChange={(e) => update(key, e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <div className="flex items-center justify-end">
        <Button type="submit" disabled={saving || !dbAvailable}>
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
