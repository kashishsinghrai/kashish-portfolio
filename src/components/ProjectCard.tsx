import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Globe } from "lucide-react";
import { GitHubIcon } from "@/components/BrandIcons";
import { TechPill } from "@/components/ui/TechPill";
import { Badge } from "@/components/ui/Badge";

export interface ProjectCardData {
  slug?: string;
  title: string;
  summary: string;
  tags: string[];
  liveUrl?: string | null;
  githubUrl?: string | null;
  coverImage?: string | null;
  year?: string | null;
  featured?: boolean;
}

function getPreviewHostLabel(project: ProjectCardData): string {
  if (project.liveUrl) {
    try {
      return new URL(project.liveUrl).host;
    } catch {
      return project.liveUrl;
    }
  }
  if (project.githubUrl) {
    return project.githubUrl.replace(/^https?:\/\/(www\.)?/, "");
  }
  return project.slug ? `/projects/${project.slug}` : "/projects";
}

export function ProjectCard({
  project,
  headingLevel = "h3",
}: {
  project: ProjectCardData;
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;
  const detailHref = project.slug ? `/projects/${project.slug}` : "/projects";
  const hostLabel = getPreviewHostLabel(project);

  return (
    <article className="surface-card project-card group flex h-full flex-col justify-between overflow-hidden p-5 sm:p-6">
      <div className="space-y-4">
        <Link
          href={detailHref}
          aria-label={`Preview ${project.title}`}
          className="block overflow-hidden rounded-xl border border-border bg-elevated transition-colors group-hover:border-primary/35"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-border" />
              <span className="h-2 w-2 rounded-full bg-border" />
              <span className="h-2 w-2 rounded-full bg-border" />
            </div>
            <span
              aria-hidden="true"
              className="truncate font-mono text-[10px] text-muted"
            >
              {hostLabel}
            </span>
          </div>

          {project.coverImage ? (
            <div className="relative aspect-[16/9] w-full overflow-hidden">
              <Image
                src={project.coverImage}
                alt={`${project.title} preview`}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 360px"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="hero-backdrop flex aspect-[16/9] w-full flex-col justify-between p-4 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface/90 px-2 py-0.5 font-mono text-[10px] text-muted">
                  <Globe className="h-3 w-3 text-accent" />
                  <span>{project.slug || "case-study"}</span>
                </span>
                <span className="h-2 w-12 rounded-full bg-primary/25" />
              </div>

              <div className="space-y-2 rounded-lg border border-border/80 bg-surface/75 p-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-accent" />
                  <span className="h-2 w-24 rounded-full bg-foreground/20" />
                </div>
                <div className="space-y-1.5">
                  <span className="block h-1.5 w-full rounded-full bg-border" />
                  <span className="block h-1.5 w-3/4 rounded-full bg-border" />
                </div>
              </div>
            </div>
          )}
        </Link>

        <div className="flex items-center justify-between gap-2">
          {project.year ? (
            <span className="font-mono text-xs text-muted">{project.year}</span>
          ) : (
            <span />
          )}
          {project.featured && <Badge variant="primary">Featured</Badge>}
        </div>

        <div className="space-y-2">
          <Heading className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
            <Link
              href={detailHref}
              className="transition-colors hover:text-primary"
            >
              {project.title}
            </Link>
          </Heading>
          <p className="text-sm leading-relaxed text-muted">
            {project.summary}
          </p>
        </div>

        {project.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {project.tags.slice(0, 6).map((tag) => (
              <TechPill key={tag}>{tag}</TechPill>
            ))}
          </div>
        )}
      </div>

      {(project.slug || project.liveUrl || project.githubUrl) && (
        <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-border pt-4 text-xs font-semibold">
          {project.slug && (
            <Link
              href={`/projects/${project.slug}`}
              className="inline-flex items-center gap-1 text-foreground transition-colors hover:text-primary"
            >
              <span>Case study</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <span>Live</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted transition-colors hover:text-foreground"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>GitHub</span>
            </a>
          )}
        </div>
      )}
    </article>
  );
}
