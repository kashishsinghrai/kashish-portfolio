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
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!hasDatabaseUrl()) return { title: "Post" };
  try {
    const post = await prisma.blogPost.findUnique({ where: { slug } });
    if (!post || !post.published) return { title: "Post Not Found" };
    return {
      title: post.title,
      description: post.content.slice(0, 160),
    };
  } catch {
    return { title: "Post" };
  }
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!hasDatabaseUrl()) notFound();

  const post = await prisma.blogPost
    .findUnique({ where: { slug } })
    .catch(() => null);

  if (!post || !post.published) {
    notFound();
  }

  return (
    <>
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
        <Link
          href="/blog"
          className="mb-8 inline-block font-mono text-xs uppercase tracking-wider text-muted hover:text-foreground"
        >
          &larr; Back to Blog
        </Link>

        <header className="mb-10 space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
            <time dateTime={post.createdAt.toISOString()}>
              {post.createdAt.toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </time>
            <span>&middot;</span>
            <span>{post.readTime} min read</span>
          </div>
          <h1>{post.title}</h1>
        </header>

        <div className="surface-card p-6 sm:p-8">
          <div className="prose-measure space-y-4 text-base leading-relaxed text-foreground">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeSanitize]}
            >
              {post.content}
            </ReactMarkdown>
          </div>
        </div>
      </article>
      <Footer />
    </>
  );
}
