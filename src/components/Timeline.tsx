import { Badge } from "@/components/ui/Badge";

export interface TimelineEntry {
  id: string;
  title: string;
  organization: string;
  type: string;
  dateRange: string;
  description: string;
  certificateRef?: string | null;
  certificateUrl?: string | null;
}

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="relative space-y-6 border-l border-border pl-6">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[29px] top-1.5 h-3 w-3 rounded-full border-2 border-primary bg-background"
          />
          <div className="surface-card space-y-2 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{entry.type}</Badge>
                <span className="font-mono text-xs text-muted">
                  {entry.dateRange}
                </span>
              </div>
              {entry.certificateRef && (
                <span className="font-mono text-xs text-accent">
                  ID: {entry.certificateRef}
                </span>
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground sm:text-lg">
                {entry.title}
              </h3>
              <p className="text-sm font-medium text-primary">
                {entry.organization}
              </p>
            </div>
            <p className="prose-measure text-sm leading-relaxed text-muted">
              {entry.description}
            </p>
            {entry.certificateUrl && (
              <a
                href={entry.certificateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-semibold text-primary hover:underline"
              >
                View certificate
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
