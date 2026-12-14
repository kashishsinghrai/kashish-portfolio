export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";
import { ProjectCard } from "@/components/ProjectCard";
import { EmptyState } from "@/components/ui/EmptyState";
import Footer from "@/components/Footer/Footer";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Web, mobile, and backend projects built by Kashish Singh.",
  alternates: { canonical: "/projects" },
};

export default async function ProjectsPage() {
  let projects: {
    id: string;
    title: string;
    description: string;
    tags: string[];
    demoUrl: string | null;
    sourceUrl: string | null;
    imageUrl: string | null;
    year: string;
    featured: boolean;
  }[] = [];

  if (hasDatabaseUrl()) {
    try {
      projects = await prisma.project.findMany({
        orderBy: { createdAt: "desc" },
      });
    } catch {
      projects = [];
    }
  }

  return (
    <>
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 md:py-20">
        <header className="mb-12 space-y-3">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
            Projects
          </p>
          <h1>Work &amp; Builds</h1>
          <p className="prose-measure text-base text-muted sm:text-lg">
            Full-stack web applications, backend APIs, authentication tools, and
            mobile apps.
          </p>
        </header>

        {projects.length === 0 ? (
          <EmptyState
            title="No projects in database yet"
            description="Projects added in the admin panel or seeded from snapshot data will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={{
                  title: project.title,
                  summary: project.description,
                  tags: project.tags,
                  liveUrl: project.demoUrl,
                  githubUrl: project.sourceUrl,
                  coverImage: project.imageUrl,
                  year: project.year,
                  featured: project.featured,
                }}
              />
            ))}
          </div>
        )}
      </div>
      <Footer />
    </>
  );
}
