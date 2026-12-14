export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";
import Footer from "@/components/Footer/Footer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!hasDatabaseUrl()) return { title: "Note" };
  try {
    const note = await prisma.note.findUnique({ where: { id } });
    if (!note) return { title: "Note Not Found" };
    return { title: note.title, description: note.content.slice(0, 160) };
  } catch {
    return { title: "Note" };
  }
}

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!hasDatabaseUrl()) notFound();

  const note = await prisma.note.findUnique({ where: { id } }).catch(() => null);
  if (!note) notFound();

  return (
    <>
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
        <Link
          href="/notes"
          className="mb-8 inline-block font-mono text-xs uppercase tracking-wider text-muted hover:text-foreground"
        >
          &larr; Back to Notes
        </Link>

        <header className="mb-8 space-y-2 border-b border-border pb-6">
          <p className="font-mono text-xs text-muted">
            {note.createdAt.toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
          <h1>{note.title}</h1>
        </header>

        <div className="surface-card p-6 sm:p-8">
          <div className="prose-measure space-y-4 text-base leading-relaxed text-foreground">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeSanitize]}
            >
              {note.content}
            </ReactMarkdown>
          </div>
        </div>
      </article>
      <Footer />
    </>
  );
}
