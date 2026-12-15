"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  Copy,
  Trash2,
  FileText,
  Pencil,
  Check,
  X,
  HardDrive,
} from "lucide-react";
import {
  purgeMediaForever,
  restoreMedia,
  softDeleteMedia,
  updateMediaAltAction,
} from "@/lib/actions/media";
import { setActiveResumeAction } from "@/lib/actions/settings";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { isPdfFile, uploadMediaAsset } from "@/lib/client-upload";
import { formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import {
  TrashSection,
  type TrashedItemSummary,
} from "@/components/admin/TrashSection";

export interface AdminMediaItem {
  id: string;
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  alt: string;
  provider: string;
  usedIn: string[];
  createdAt: string;
}

export function MediaManager({
  initialMedia,
  initialTrashed,
  provider,
  dbAvailable,
}: {
  initialMedia: AdminMediaItem[];
  initialTrashed: TrashedItemSummary[];
  provider: string;
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [file, setFile] = React.useState<File | null>(null);
  const [alt, setAlt] = React.useState("");
  const [publishAsResume, setPublishAsResume] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);
  const [settingResumeId, setSettingResumeId] = React.useState<string | null>(
    null,
  );

  const [editingAltId, setEditingAltId] = React.useState<string | null>(null);
  const [editingAltText, setEditingAltText] = React.useState("");
  const [deleteTarget, setDeleteTarget] = React.useState<AdminMediaItem | null>(
    null,
  );
  const [deleting, setDeleting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadMediaAsset(file, alt);
      const shouldSetResume = isPdfFile(file) && publishAsResume;
      if (shouldSetResume) {
        await setActiveResumeAction(uploaded.url, getClientCsrfToken());
      }

      setFile(null);
      setAlt("");
      toast({
        title: shouldSetResume
          ? "Resume PDF uploaded & published"
          : "Asset uploaded",
        description: shouldSetResume
          ? `${file.name} is now live on /resume.`
          : `${file.name} is ready in your media library.`,
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not upload.",
        variant: "error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSetAsResume = async (item: AdminMediaItem) => {
    setSettingResumeId(item.id);
    try {
      await setActiveResumeAction(item.url, getClientCsrfToken());
      toast({
        title: "Active resume updated",
        description: `"${item.filename}" is now live on /resume.`,
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not set resume",
        description:
          err instanceof Error ? err.message : "Try again in Settings.",
        variant: "error",
      });
    } finally {
      setSettingResumeId(null);
    }
  };

  const handleSaveAlt = async (id: string) => {
    try {
      await updateMediaAltAction(id, editingAltText, getClientCsrfToken());
      setEditingAltId(null);
      toast({ title: "Alt text updated", variant: "success" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Alt text invalid.",
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await softDeleteMedia(deleteTarget.id, getClientCsrfToken());
      toast({
        title: "Moved to trash",
        description: `"${deleteTarget.filename}" is recoverable for 30 days.`,
        variant: "info",
      });
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      toast({
        title: "Asset in use",
        description:
          err instanceof Error ? err.message : "Cannot delete referenced media.",
        variant: "error",
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (id: string) => {
    setRestoringId(id);
    try {
      await restoreMedia(id, getClientCsrfToken());
      toast({ title: "Media restored", variant: "success" });
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  };

  const handlePurgeForever = async (id: string) => {
    try {
      await purgeMediaForever(id, getClientCsrfToken());
      toast({ title: "Deleted permanently from storage", variant: "info" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Purge blocked",
        description: err instanceof Error ? err.message : "Could not purge.",
        variant: "error",
      });
    }
  };

  const copyUrl = async (url: string) => {
    await navigator.clipboard.writeText(url);
    toast({ title: "URL copied to clipboard", variant: "info" });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Media Library
          </h1>
          <p className="mt-1 text-sm text-muted">
            Upload project screenshots, avatars, and PDFs (up to 5 MB). Alt text is required on every asset.
          </p>
        </div>
        <Badge variant="outline">
          <HardDrive className="mr-1.5 h-3.5 w-3.5" />
          Storage: {provider}
        </Badge>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Media uploads require PostgreSQL.
        </div>
      )}

      {/* Upload form */}
      <form onSubmit={handleUpload} className="surface-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-foreground">
          Upload new file
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              File (JPEG, PNG, WebP, AVIF, PDF · max 5 MB) *
            </label>
            <input
              type="file"
              required
              accept="image/jpeg,image/png,image/webp,image/avif,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-border bg-elevated/60 p-2 text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">
              Descriptive alt text *
            </label>
            <input
              required
              minLength={2}
              maxLength={240}
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              placeholder="e.g. Navojit Auth mobile login screen"
              className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground"
            />
          </div>
        </div>

        {file && isPdfFile(file) && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={publishAsResume}
              onChange={(e) => setPublishAsResume(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
            Set this PDF as active Resume on /resume
          </label>
        )}

        <Button type="submit" disabled={!file || uploading || !dbAvailable}>
          <Upload className="h-4 w-4" />
          {uploading ? "Uploading..." : "Upload asset"}
        </Button>
      </form>

      {/* Assets grid */}
      {initialMedia.length === 0 ? (
        <div className="surface-card p-8 text-center text-sm text-muted">
          No media assets uploaded yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {initialMedia.map((item) => {
            const isPdf = item.mimeType === "application/pdf";
            const isActiveResume = item.usedIn.includes("Settings: Resume PDF");
            return (
              <div
                key={item.id}
                className="surface-card flex flex-col justify-between overflow-hidden"
              >
                <div className="relative flex h-44 items-center justify-center border-b border-border bg-elevated/40">
                  {isPdf ? (
                    <div className="flex flex-col items-center gap-2 text-muted">
                      <FileText className="h-10 w-10 text-primary" />
                      <span className="font-mono text-xs">PDF Document</span>
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.url}
                      alt={item.alt}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-semibold text-foreground text-sm">
                      {item.filename}
                    </p>
                    <span className="shrink-0 font-mono text-xs text-muted">
                      {formatBytes(item.sizeBytes)}
                    </span>
                  </div>

                  {editingAltId === item.id ? (
                    <div className="flex gap-1.5">
                      <input
                        value={editingAltText}
                        onChange={(e) => setEditingAltText(e.target.value)}
                        className="h-9 flex-1 rounded-lg border border-border bg-elevated px-2.5 text-xs text-foreground"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        aria-label="Save alt text"
                        onClick={() => handleSaveAlt(item.id)}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Cancel editing"
                        onClick={() => setEditingAltId(null)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-muted line-clamp-2">
                        {item.alt}
                      </p>
                      <button
                        type="button"
                        aria-label={`Edit alt text for ${item.filename}`}
                        onClick={() => {
                          setEditingAltId(item.id);
                          setEditingAltText(item.alt);
                        }}
                        className="shrink-0 text-muted hover:text-foreground cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {item.usedIn.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.usedIn.map((u) => (
                        <Badge key={u} variant="accent">
                          {u}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => copyUrl(item.url)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy URL
                      </Button>
                      {isPdf && !isActiveResume && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={settingResumeId === item.id || !dbAvailable}
                          onClick={() => handleSetAsResume(item)}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {settingResumeId === item.id
                            ? "Linking..."
                            : "Set as Resume"}
                        </Button>
                      )}
                    </div>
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
              </div>
            );
          })}
        </div>
      )}

      {initialTrashed.length > 0 && (
        <div className="space-y-3">
          <TrashSection
            items={initialTrashed}
            restoringId={restoringId}
            onRestore={handleRestore}
          />
          <div className="flex flex-wrap gap-2">
            {initialTrashed.map((item) => (
              <Button
                key={item.id}
                type="button"
                size="sm"
                variant="ghost"
                className="text-xs text-danger hover:bg-danger/10"
                onClick={() => handlePurgeForever(item.id)}
              >
                Purge &quot;{item.label}&quot; from storage forever
              </Button>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Move "${deleteTarget?.filename ?? ""}" to trash?`}
        description={
          deleteTarget && deleteTarget.usedIn.length > 0
            ? `Currently referenced by: ${deleteTarget.usedIn.join(", ")}. Deletion will be blocked until detached.`
            : "This asset will move to Trash for 30 days."
        }
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
