"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface TrashedItemSummary {
  id: string;
  label: string;
  subtitle?: string;
  remainingDays: number;
}

export function TrashSection({
  title = "Recently deleted (30-day restore window)",
  items,
  restoringId,
  onRestore,
}: {
  title?: string;
  items: TrashedItemSummary[];
  restoringId: string | null;
  onRestore: (id: string) => void;
}) {
  if (items.length === 0) return null;

  return (
    <section className="surface-card border-border/80 p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-muted">
        <Trash2 className="h-4 w-4" />
        <h2>{title}</h2>
      </div>
      <div className="divide-y divide-border">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
          >
            <div className="min-w-0">
              <p className="font-medium text-foreground">{item.label}</p>
              <p className="text-xs text-muted">
                {item.subtitle ? `${item.subtitle} · ` : ""}
                {item.remainingDays} day{item.remainingDays === 1 ? "" : "s"} left to restore
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={restoringId === item.id}
              onClick={() => onRestore(item.id)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {restoringId === item.id ? "Restoring..." : "Restore"}
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}
