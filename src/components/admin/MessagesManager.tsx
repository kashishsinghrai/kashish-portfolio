"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  MailOpen,
  Mail,
  Archive,
  ArchiveRestore,
  Trash2,
  Download,
  Reply,
} from "lucide-react";
import {
  exportMessagesCsvAction,
  restoreMessage,
  setMessageArchivedAction,
  setMessageReadAction,
  softDeleteMessage,
} from "@/lib/actions/messages";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import {
  TrashSection,
  type TrashedItemSummary,
} from "@/components/admin/TrashSection";

export interface AdminMessageItem {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  body: string;
  read: boolean;
  archived: boolean;
  createdAt: string;
}

export function MessagesManager({
  initialMessages,
  initialTrashed,
  dbAvailable,
}: {
  initialMessages: AdminMessageItem[];
  initialTrashed: TrashedItemSummary[];
  dbAvailable: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [filter, setFilter] = React.useState<"inbox" | "unread" | "archived">(
    "inbox",
  );
  const [selectedId, setSelectedId] = React.useState<string | null>(
    initialMessages[0]?.id ?? null,
  );
  const [deleteTarget, setDeleteTarget] =
    React.useState<AdminMessageItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const visibleMessages = React.useMemo(() => {
    return initialMessages.filter((msg) => {
      if (filter === "archived") return msg.archived;
      if (filter === "unread") return !msg.archived && !msg.read;
      return !msg.archived;
    });
  }, [initialMessages, filter]);

  const selected =
    visibleMessages.find((m) => m.id === selectedId) ?? visibleMessages[0] ?? null;

  const handleToggleRead = async (msg: AdminMessageItem) => {
    try {
      await setMessageReadAction(msg.id, !msg.read, getClientCsrfToken());
      toast({
        title: !msg.read ? "Marked as read" : "Marked as unread",
        variant: "info",
      });
      router.refresh();
    } catch {
      toast({ title: "Failed to update message", variant: "error" });
    }
  };

  const handleToggleArchive = async (msg: AdminMessageItem) => {
    try {
      await setMessageArchivedAction(
        msg.id,
        !msg.archived,
        getClientCsrfToken(),
      );
      toast({
        title: !msg.archived ? "Archived" : "Moved to inbox",
        variant: "info",
      });
      router.refresh();
    } catch {
      toast({ title: "Failed to update archive status", variant: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await softDeleteMessage(deleteTarget.id, getClientCsrfToken());
      toast({
        title: "Moved to trash",
        description: "Recoverable for 30 days.",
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
      await restoreMessage(id, getClientCsrfToken());
      toast({ title: "Message restored", variant: "success" });
      router.refresh();
    } finally {
      setRestoringId(null);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const { csv, filename } = await exportMessagesCsvAction(
        getClientCsrfToken(),
      );
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
      toast({ title: "CSV downloaded", variant: "success" });
    } catch {
      toast({ title: "CSV export failed", variant: "error" });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Messages Inbox
          </h1>
          <p className="mt-1 text-sm text-muted">
            All contact form submissions are stored persistently in PostgreSQL.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          disabled={!dbAvailable || initialMessages.length === 0 || exporting}
          onClick={handleExportCsv}
        >
          <Download className="h-4 w-4" />
          {exporting ? "Exporting..." : "Export CSV"}
        </Button>
      </div>

      {!dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Messages cannot be loaded offline.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "inbox", label: "Inbox" },
            { key: "unread", label: "Unread" },
            { key: "archived", label: "Archived" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`h-9 rounded-xl px-4 text-xs font-semibold transition-colors cursor-pointer ${
              filter === tab.key
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-surface text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* List */}
        <div className="space-y-2.5 lg:col-span-2">
          {visibleMessages.length === 0 ? (
            <div className="surface-card p-6 text-center text-sm text-muted">
              No messages in this view.
            </div>
          ) : (
            visibleMessages.map((msg) => {
              const active = selected?.id === msg.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-primary bg-primary/5"
                      : "border-border bg-surface hover:bg-elevated/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {msg.name}
                      </p>
                      <p className="truncate text-xs text-muted">{msg.email}</p>
                    </div>
                    {!msg.read && <Badge variant="primary">New</Badge>}
                  </div>
                  <p className="mt-2 truncate text-xs font-medium text-foreground">
                    {msg.subject || "Portfolio contact inquiry"}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">
                    {msg.body}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Reader pane */}
        <div className="lg:col-span-3">
          {!selected ? (
            <div className="surface-card p-8 text-center text-sm text-muted">
              Select a message to read and reply.
            </div>
          ) : (
            <article className="surface-card space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-foreground">
                    {selected.subject || "Portfolio contact inquiry"}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    From <span className="font-medium text-foreground">{selected.name}</span>{" "}
                    (<span className="font-mono text-xs">{selected.email}</span>)
                  </p>
                  <time className="mt-1 block font-mono text-xs text-muted">
                    {selected.createdAt.replace("T", " ").slice(0, 19)} UTC
                  </time>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => handleToggleRead(selected)}
                  >
                    {selected.read ? (
                      <>
                        <Mail className="h-3.5 w-3.5" />
                        Mark unread
                      </>
                    ) : (
                      <>
                        <MailOpen className="h-3.5 w-3.5" />
                        Mark read
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => handleToggleArchive(selected)}
                  >
                    {selected.archived ? (
                      <>
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        Unarchive
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => setDeleteTarget(selected)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {selected.body}
              </p>

              <div className="border-t border-border pt-4">
                <a
                  href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(
                    `Re: ${selected.subject || "Portfolio inquiry"}`,
                  )}`}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Reply className="h-4 w-4" />
                  Reply via Email
                </a>
              </div>
            </article>
          )}
        </div>
      </div>

      <TrashSection
        items={initialTrashed}
        restoringId={restoringId}
        onRestore={handleRestore}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Move message to trash?"
        description="You can restore deleted messages from Trash for 30 days."
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
