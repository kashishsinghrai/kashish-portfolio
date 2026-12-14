import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import Footer from "@/components/Footer/Footer";
import { Skeleton } from "@/components/ui/Skeleton";
import { TechPill } from "@/components/ui/TechPill";
import { getPublicPostBySlug, getPublicSetting } from "@/lib/content";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublicPostBySlug(slug);
  if (!post) return { title: "Post Not Found" };
  return {
    title: post.seoTitle || post.title,
    description:
      post.seoDescription || post.summary || post.content.slice(0, 160),
    alternates: { canonical: `/blog/${post.slug}` },
  };
}

async function BlogPostBody({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [post, setting] = await Promise.all([
    getPublicPostBySlug(slug),
    getPublicSetting(),
  ]);

  if (!post) {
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
            {post.publishedAt && (
              <>
                <time dateTime={post.publishedAt}>
                  {new Date(post.publishedAt).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </time>
                <span>&middot;</span>
              </>
            )}
            <span>{post.readTime} min read</span>
          </div>
          <h1>{post.title}</h1>
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {post.tags.map((tag) => (
                <TechPill key={tag}>{tag}</TechPill>
              ))}
            </div>
          )}
        </header>

        <div className="surface-card p-6 sm:p-8">
          <MarkdownRenderer content={post.content} />
        </div>
      </article>
      <Footer
        footerText={setting.footerText}
        githubUrl={setting.githubUrl}
        linkedinUrl={setting.linkedinUrl}
        contactEmail={setting.contactEmail}
      />
    </>
  );
}

export default function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <BlogPostBody params={params} />
    </Suspense>
  );
}
