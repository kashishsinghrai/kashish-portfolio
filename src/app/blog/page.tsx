import Link from "next/link";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";
import Footer from "@/components/Footer/Footer";
import { getPublicPosts, getPublicSetting } from "@/lib/content";

export const metadata: Metadata = {
  title: "Blog",
  description: "Technical writing and engineering notes by Kashish Singh.",
  alternates: { canonical: "/blog" },
};

export default async function BlogArchivePage() {
  const [posts, setting] = await Promise.all([
    getPublicPosts(),
    getPublicSetting(),
  ]);

  return (
    <>
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 md:py-20">
        <header className="mb-12 space-y-3">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
            Writing
          </p>
          <h1>Blog</h1>
          <p className="prose-measure text-base text-muted sm:text-lg">
            Technical notes on backend development, databases, and full-stack
            engineering.
          </p>
        </header>

        {posts.length === 0 ? (
          <EmptyState
            title="No published posts yet"
            description="Articles published from the admin CMS will appear here."
          />
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="surface-card flex flex-col justify-between gap-3 p-6 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  {post.publishedAt && (
                    <p className="font-mono text-xs text-muted">
                      {new Date(post.publishedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "2-digit",
                        year: "numeric",
                      })}
                    </p>
                  )}
                  <h2 className="text-lg font-bold text-foreground">
                    {post.title}
                  </h2>
                </div>
                <span className="font-mono text-xs text-muted">
                  {post.readTime} min read
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
      <Footer
        footerText={setting.footerText}
        githubUrl={setting.githubUrl}
        linkedinUrl={setting.linkedinUrl}
        contactEmail={setting.contactEmail}
      />
    </>
  );
}
