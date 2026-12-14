"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, Upload, RefreshCw, DatabaseBackup } from "lucide-react";
import {
  exportPortfolioBackupAction,
  importPortfolioBackupAction,
  reseedGroundTruthAction,
  syncLocalSnapshotAction,
} from "@/lib/actions/data-tools";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";

export function DataToolsSection({ dbAvailable }: { dbAvailable: boolean }) {
  const router = useRouter();
  const { toast } = useToast();

  const [exporting, setExporting] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [reseedOpen, setReseedOpen] = React.useState(false);
  const [reseeding, setReseeding] = React.useState(false);
  const [syncingSnapshot, setSyncingSnapshot] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { json, filename } = await exportPortfolioBackupAction(
        getClientCsrfToken(),
      );
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
      toast({ title: "Backup exported", variant: "success" });
    } catch (err) {
      toast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      await importPortfolioBackupAction(text, getClientCsrfToken());
      toast({
        title: "Backup imported",
        description: "Content restored and public pages revalidated.",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Import failed",
        description: err instanceof Error ? err.message : "Invalid JSON backup.",
        variant: "error",
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleReseed = async () => {
    setReseeding(true);
    try {
      await reseedGroundTruthAction(getClientCsrfToken());
      toast({
        title: "Ground-truth content re-seeded",
        description: "Settings, projects, skills, and experience synced.",
        variant: "success",
      });
      setReseedOpen(false);
      router.refresh();
    } catch (err) {
      toast({
        title: "Re-seed failed",
        description: err instanceof Error ? err.message : "Database error.",
        variant: "error",
      });
      setReseeding(false);
    }
  };

  const handleSyncSnapshot = async () => {
    setSyncingSnapshot(true);
    try {
      await syncLocalSnapshotAction(getClientCsrfToken());
      toast({
        title: "Local snapshot updated",
        description: "Wrote live DB state into content/snapshot.json.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Snapshot sync skipped",
        description: err instanceof Error ? err.message : "Unavailable here.",
        variant: "info",
      });
    } finally {
      setSyncingSnapshot(false);
    }
  };

  return (
    <section className="surface-card space-y-5 p-6">
      <div className="flex items-center gap-2">
        <DatabaseBackup className="h-4 w-4 text-primary" />
        <h2 className="font-display text-lg font-bold text-foreground">
          Data Tools & Backups
        </h2>
      </div>
      <p className="text-sm text-muted">
        Export all portfolio content to JSON, restore from a backup file, or re-seed default facts without touching your password or sessions.
      </p>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={!dbAvailable || exporting}
          onClick={handleExport}
        >
          <Download className="h-4 w-4" />
          {exporting ? "Exporting..." : "Export JSON backup"}
        </Button>

        <Button
          type="button"
          variant="secondary"
          disabled={!dbAvailable || importing}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          {importing ? "Importing..." : "Import JSON backup"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />

        <Button
          type="button"
          variant="secondary"
          disabled={!dbAvailable || syncingSnapshot}
          onClick={handleSyncSnapshot}
        >
          <RefreshCw className="h-4 w-4" />
          {syncingSnapshot ? "Syncing..." : "Sync snapshot.json"}
        </Button>

        <Button
          type="button"
          variant="danger"
          disabled={!dbAvailable}
          onClick={() => setReseedOpen(true)}
        >
          <RefreshCw className="h-4 w-4" />
          Re-seed default content
        </Button>
      </div>

      <ConfirmDialog
        open={reseedOpen}
        onOpenChange={setReseedOpen}
        title="Re-seed default ground-truth content?"
        description="This updates seeded projects, skills, experience, achievements, and settings back to the initial baseline while preserving custom additions, messages, and your password."
        confirmLabel="Re-seed content"
        loading={reseeding}
        onConfirm={handleReseed}
      />
    </section>
  );
}
