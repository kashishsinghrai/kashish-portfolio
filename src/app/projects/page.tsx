import type { Metadata } from "next";
import { ProjectCard } from "@/components/ProjectCard";
import { EmptyState } from "@/components/ui/EmptyState";
import Footer from "@/components/Footer/Footer";
import { getPublicProjects, getPublicSetting } from "@/lib/content";

export const metadata: Metadata = {
  title: "Projects",
  description: "Web, mobile, and backend projects built by Kashish Singh.",
  alternates: { canonical: "/projects" },
};

export default async function ProjectsPage() {
  const [projects, setting] = await Promise.all([
    getPublicProjects(false),
    getPublicSetting(),
  ]);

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
            title="No projects published yet"
            description="Projects published from the admin panel will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                headingLevel="h2"
                project={{
                  slug: project.slug,
                  title: project.title,
                  summary: project.summary,
                  tags: project.techTags,
                  liveUrl: project.liveUrl,
                  githubUrl: project.githubUrl,
                  coverImage: project.coverImage,
                  year: project.endDate || project.startDate,
                  featured: project.featured,
                }}
              />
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
