import Image from "next/image";

interface ParsedEdge {
  fromId: string;
  fromLabel: string;
  edgeLabel?: string;
  toId: string;
  toLabel: string;
}

function parseNodeToken(raw: string): { id: string; label: string } {
  const cleaned = raw.trim();
  const match = /^([A-Za-z0-9_-]+)\s*[\[\(\{]+["']?([^\]\)\}]+?)["']?[\]\)\}]+$/.exec(
    cleaned,
  );
  if (match) {
    return { id: match[1], label: match[2].trim() };
  }
  return { id: cleaned, label: cleaned };
}

function parseMermaidEdges(source: string): ParsedEdge[] {
  const edges: ParsedEdge[] = [];
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (
      !line ||
      line.startsWith("%%") ||
      line.startsWith("flowchart") ||
      line.startsWith("graph")
    ) {
      continue;
    }
    const edgeMatch =
      /^(.+?)\s*--?>\|([^|]+)\|\s*(.+)$/.exec(line) ||
      /^(.+?)\s*--+>\s*(.+)$/.exec(line);
    if (!edgeMatch) continue;

    if (edgeMatch.length === 4) {
      const from = parseNodeToken(edgeMatch[1]);
      const to = parseNodeToken(edgeMatch[3]);
      edges.push({
        fromId: from.id,
        fromLabel: from.label,
        edgeLabel: edgeMatch[2].trim(),
        toId: to.id,
        toLabel: to.label,
      });
    } else if (edgeMatch.length === 3) {
      const from = parseNodeToken(edgeMatch[1]);
      const to = parseNodeToken(edgeMatch[2]);
      edges.push({
        fromId: from.id,
        fromLabel: from.label,
        toId: to.id,
        toLabel: to.label,
      });
    }
  }
  return edges;
}

export function ArchitectureDiagram({ spec }: { spec: string }) {
  const trimmed = spec.trim();

  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-elevated">
        <Image
          src={trimmed}
          alt="System architecture diagram"
          fill
          sizes="(max-width: 768px) 100vw, 800px"
          className="object-contain p-2"
        />
      </div>
    );
  }

  const edges = parseMermaidEdges(trimmed);

  return (
    <div className="surface-card space-y-4 p-5">
      {edges.length > 0 ? (
        <div
          role="img"
          aria-label="Architecture data flow diagram"
          className="space-y-2.5"
        >
          {edges.map((edge, idx) => (
            <div
              key={`${edge.fromId}-${edge.toId}-${idx}`}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-elevated/70 p-3 text-xs sm:text-sm"
            >
              <span className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 font-medium text-foreground">
                {edge.fromLabel}
              </span>
              <span className="font-mono text-xs text-muted">
                {edge.edgeLabel ? `-- ${edge.edgeLabel} -->` : "-->"}
              </span>
              <span className="rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1 font-medium text-foreground">
                {edge.toLabel}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <pre className="overflow-x-auto rounded-xl border border-border bg-elevated p-4 font-mono text-xs text-foreground">
          <code>{trimmed}</code>
        </pre>
      )}
    </div>
  );
}
