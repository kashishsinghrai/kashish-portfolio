"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";

export function MarkdownEditor({
  label,
  value,
  onChange,
  rows = 10,
  placeholder = "Write Markdown...",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  rows?: number;
  placeholder?: string;
  required?: boolean;
}) {
  const [tab, setTab] = React.useState<"write" | "preview" | "split">("write");

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          {label}
        </span>
        <div className="inline-flex rounded-xl border border-border bg-elevated p-0.5 text-xs">
          {(["write", "preview", "split"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTab(mode)}
              className={`rounded-lg px-3 py-1.5 font-medium capitalize transition-colors cursor-pointer ${
                tab === mode
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div
        className={
          tab === "split" ? "grid grid-cols-1 gap-3 lg:grid-cols-2" : ""
        }
      >
        {(tab === "write" || tab === "split") && (
          <textarea
            required={required}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-xl border border-border bg-elevated p-3.5 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
          />
        )}

        {(tab === "preview" || tab === "split") && (
          <div className="min-h-[200px] rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed text-foreground">
            {value.trim().length === 0 ? (
              <p className="italic text-muted">Nothing to preview yet.</p>
            ) : (
              <div className="space-y-3">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeSanitize]}
                >
                  {value}
                </ReactMarkdown>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
