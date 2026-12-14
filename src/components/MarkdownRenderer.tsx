import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { codeToTokens, type BundledLanguage, type ThemedToken } from "shiki";

async function HighlightedCodeBlock({
  code,
  lang,
}: {
  code: string;
  lang: string;
}) {
  let tokens: ThemedToken[][] | null = null;
  try {
    const result = await codeToTokens(code, {
      lang: (lang || "text") as BundledLanguage,
      theme: "github-dark",
    });
    tokens = result.tokens;
  } catch {
    tokens = null;
  }

  if (!tokens) {
    return (
      <pre className="my-4 overflow-x-auto rounded-xl border border-border bg-elevated p-4 font-mono text-xs leading-relaxed text-foreground sm:text-sm">
        <code>{code}</code>
      </pre>
    );
  }

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-border bg-[#0d1117]">
      {lang && (
        <div className="border-b border-white/10 px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
          {lang}
        </div>
      )}
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed sm:text-sm">
        <code>
          {tokens.map((line, lineIdx) => (
            <span key={lineIdx} className="block">
              {line.length === 0 ? "\n" : null}
              {line.map((token, tokenIdx) => (
                <span key={tokenIdx} style={{ color: token.color }}>
                  {token.content}
                </span>
              ))}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="prose-measure space-y-4 text-base leading-relaxed text-foreground">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          h1: ({ children }) => (
            <h2 className="mt-8 text-2xl font-bold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h2 className="mt-8 text-xl font-bold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-6 text-lg font-bold tracking-tight text-foreground">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-base leading-relaxed text-muted">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 pl-5 text-muted">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 pl-5 text-muted">
              {children}
            </ol>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target={href?.startsWith("http") ? "_blank" : undefined}
              rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-primary pl-4 italic text-muted">
              {children}
            </blockquote>
          ),
          code: ({ className, children }) => {
            const match = /language-(\w+)/.exec(className || "");
            const raw = String(children).replace(/\n$/, "");
            const isBlock = Boolean(match) || raw.includes("\n");
            if (!isBlock) {
              return (
                <code className="rounded-md border border-border bg-elevated px-1.5 py-0.5 font-mono text-xs text-foreground">
                  {children}
                </code>
              );
            }
            return <HighlightedCodeBlock code={raw} lang={match?.[1] ?? ""} />;
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
