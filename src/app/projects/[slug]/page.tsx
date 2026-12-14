import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
} from "lucide-react";
import { GitHubIcon } from "@/components/BrandIcons";
import { ArchitectureDiagram } from "@/components/ArchitectureDiagram";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import Footer from "@/components/Footer/Footer";
import { TechPill } from "@/components/ui/TechPill";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  getPublicProjectBySlug,
  getPublicProjects,
  getPublicSetting,
} from "@/lib/content";

export async function generateStaticParams() {
  const projects = await getPublicProjects(false);
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublicProjectBySlug(slug);
  if (!project) return { title: "Project Not Found" };

  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title: `${project.title} | Kashish Singh`,
      description: project.summary,
      type: "article",
    },
  };
}

async function ProjectCaseStudyBody({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [project, allProjects, setting] = await Promise.all([
    getPublicProjectBySlug(slug),
    getPublicProjects(false),
    getPublicSetting(),
  ]);

  if (!project) {
    notFound();
  }

  const currentIdx = allProjects.findIndex((p) => p.slug === project.slug);
  const prevProject = currentIdx > 0 ? allProjects[currentIdx - 1] : null;
  const nextProject =
    currentIdx >= 0 && currentIdx < allProjects.length - 1
      ? allProjects[currentIdx + 1]
      : null;

  return (
    <>
      <article className="mx-auto max-w-4xl px-4 py-14 sm:px-6 md:py-20">
        <Link
          href="/projects"
          className="mb-8 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All projects</span>
        </Link>

        <header className="space-y-5 border-b border-border pb-8">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
            {(project.startDate || project.endDate) && (
              <span>
                {[project.startDate, project.endDate]
                  .filter(Boolean)
                  .join(" – ")}
              </span>
            )}
            {project.role && (
              <>
                <span>&middot;</span>
                <span>Role: {project.role}</span>
              </>
            )}
          </div>

          <h1>{project.title}</h1>
          <p className="prose-measure text-base leading-relaxed text-muted sm:text-lg">
            {project.summary}
          </p>

          {project.techTags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {project.techTags.map((tag) => (
                <TechPill key={tag}>{tag}</TechPill>
              ))}
            </div>
          )}

          {(project.liveUrl || project.githubUrl || project.docsUrl) && (
            <div className="flex flex-wrap gap-3 pt-2">
              {project.liveUrl && (
                <Button asChild size="sm">
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Live site</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </Button>
              )}
              {project.githubUrl && (
                <Button asChild variant="secondary" size="sm">
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <GitHubIcon className="h-4 w-4" />
                    <span>Repository</span>
                  </a>
                </Button>
              )}
              {project.docsUrl && (
                <Button asChild variant="secondary" size="sm">
                  <a
                    href={project.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>Docs</span>
                  </a>
                </Button>
              )}
            </div>
          )}
        </header>

        {project.coverImage && (
          <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-elevated">
            <div className="flex items-center gap-1.5 border-b border-border bg-surface px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-border" />
            </div>
            <div className="relative aspect-[16/9] w-full">
              <Image
                src={project.coverImage}
                alt={`${project.title} screenshot`}
                fill
                sizes="(max-width: 768px) 100vw, 896px"
                className="object-cover"
                priority
              />
            </div>
          </div>
        )}

        <div className="mt-10 space-y-10">
          {project.longDescription && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold">Overview</h2>
              <MarkdownRenderer content={project.longDescription} />
            </section>
          )}

          {project.problem && (
            <section className="surface-card space-y-2 p-6">
              <h2 className="text-lg font-bold">Problem</h2>
              <p className="prose-measure text-sm leading-relaxed text-muted sm:text-base">
                {project.problem}
              </p>
            </section>
          )}

          {(project.approach || project.architectureDiagram) && (
            <section className="space-y-4">
              <h2 className="text-xl font-bold">Approach &amp; Architecture</h2>
              {project.approach && (
                <p className="prose-measure text-sm leading-relaxed text-muted sm:text-base">
                  {project.approach}
                </p>
              )}
              {project.architectureDiagram && (
                <ArchitectureDiagram spec={project.architectureDiagram} />
              )}
            </section>
          )}

          {project.challenges && (
            <section className="surface-card space-y-2 p-6">
              <h2 className="text-lg font-bold">Challenges &amp; Lessons</h2>
              <p className="prose-measure text-sm leading-relaxed text-muted sm:text-base">
                {project.challenges}
              </p>
            </section>
          )}

          {project.images.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-bold">Screenshots</h2>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {project.images.map((img) => (
                  <figure
                    key={img.id}
                    className="overflow-hidden rounded-2xl border border-border bg-surface"
                  >
                    <div className="flex items-center gap-1.5 border-b border-border px-3 py-2">
                      <span className="h-2 w-2 rounded-full bg-border" />
                      <span className="h-2 w-2 rounded-full bg-border" />
                      <span className="h-2 w-2 rounded-full bg-border" />
                    </div>
                    <div className="relative aspect-[16/10] w-full bg-elevated">
                      <Image
                        src={img.url}
                        alt={img.alt}
                        fill
                        sizes="(max-width: 768px) 100vw, 430px"
                        className="object-cover"
                      />
                    </div>
                    {img.caption && (
                      <figcaption className="border-t border-border px-4 py-2.5 text-xs text-muted">
                        {img.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </section>
          )}

          {project.results && (
            <section className="surface-card space-y-2 p-6">
              <h2 className="text-lg font-bold">Results</h2>
              <p className="prose-measure text-sm leading-relaxed text-muted sm:text-base">
                {project.results}
              </p>
            </section>
          )}
        </div>

        {(prevProject || nextProject) && (
          <nav
            aria-label="Project navigation"
            className="mt-14 grid grid-cols-1 gap-4 border-t border-border pt-8 sm:grid-cols-2"
          >
            {prevProject ? (
              <Link
                href={`/projects/${prevProject.slug}`}
                className="surface-card flex flex-col gap-1 p-5"
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous project
                </span>
                <span className="font-semibold text-foreground">
                  {prevProject.title}
                </span>
              </Link>
            ) : (
              <div />
            )}
            {nextProject && (
              <Link
                href={`/projects/${nextProject.slug}`}
                className="surface-card flex flex-col items-end gap-1 p-5 text-right"
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                  Next project
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
                <span className="font-semibold text-foreground">
                  {nextProject.title}
                </span>
              </Link>
            )}
          </nav>
        )}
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

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <ProjectCaseStudyBody params={params} />
    </Suspense>
  );
}
