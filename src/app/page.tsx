import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import Hero from "@/components/Hero/Hero";
import Footer from "@/components/Footer/Footer";
import { AchievementsSection } from "@/components/AchievementsSection";
import { ProjectCard } from "@/components/ProjectCard";
import { SkillsGrid } from "@/components/SkillsGrid";
import { Timeline } from "@/components/Timeline";
import { ContactForm } from "@/components/ContactForm";
import { FadeIn } from "@/components/FadeIn";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Button } from "@/components/ui/Button";
import {
  getPublicAchievements,
  getPublicExperiences,
  getPublicPosts,
  getPublicProjects,
  getPublicSetting,
  getPublicSkillCategories,
  isValidUploadedResumeUrl,
} from "@/lib/content";
import { getSiteUrl } from "@/lib/env";
import { buildHomeJsonLd } from "@/lib/seo";

export default async function HomePage() {
  const [
    setting,
    featuredProjects,
    skillCategories,
    experiences,
    achievements,
    posts,
  ] = await Promise.all([
    getPublicSetting(),
    getPublicProjects(true),
    getPublicSkillCategories(),
    getPublicExperiences(),
    getPublicAchievements(),
    getPublicPosts(),
  ]);

  const topFeatured = featuredProjects.slice(0, 3);
  const latestPosts = posts.slice(0, 3);
  const homeJsonLd = buildHomeJsonLd({
    siteUrl: getSiteUrl(),
    setting,
    skillCategories,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(homeJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Hero
        openToInternships={setting.showOpenToWork}
        chipText={setting.heroChipText}
        heading={setting.heroHeading}
        subheading={setting.heroSubheading}
        githubUrl={setting.githubUrl}
        linkedinUrl={setting.linkedinUrl}
        contactEmail={setting.contactEmail}
        resumeAvailable={isValidUploadedResumeUrl(setting.resumeUrl)}
        resumeFilename={setting.resumeFilename}
      />

      {/* 2. Featured Projects */}
      <section
        id="featured-projects"
        aria-labelledby="featured-projects-heading"
        className="mx-auto max-w-280 scroll-mt-28 px-4 py-16 sm:px-6"
      >
        <SectionHeader
          id="featured-projects-heading"
          eyebrow="Selected Work"
          title="Featured Projects"
          subtitle="Projects spanning authentication systems, full-stack web apps, and mobile backends."
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/projects">
                <span>All projects</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          }
          className="mb-8"
        />
        <div
          className={
            topFeatured.length === 2
              ? "grid grid-cols-1 gap-6 md:grid-cols-2"
              : "grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          }
        >
          {topFeatured.map((project, idx) => (
            <FadeIn key={project.id} delay={idx * 0.05}>
              <ProjectCard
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
            </FadeIn>
          ))}
        </div>
      </section>

      {/* 3. Skills */}
      <section
        id="skills"
        aria-labelledby="skills-heading"
        className="mx-auto max-w-280 scroll-mt-28 border-t border-border px-4 py-16 sm:px-6"
      >
        <SectionHeader
          id="skills-heading"
          eyebrow="Technical Stack"
          title="Skills &amp; Tools"
          subtitle="Grouped by area. Hover or tap any skill to inspect proficiency level."
          className="mb-8"
        />
        <SkillsGrid categories={skillCategories} />
      </section>

      {/* 4. Experience & Training */}
      <section
        id="experience"
        aria-labelledby="experience-heading"
        className="mx-auto max-w-280 scroll-mt-28 border-t border-border px-4 py-16 sm:px-6"
      >
        <SectionHeader
          id="experience-heading"
          eyebrow="Background"
          title="Experience &amp; Training"
          subtitle="Academic progression and verified technical training programs."
          className="mb-8"
        />
        <Timeline
          entries={experiences.map((e) => ({
            id: e.id,
            title: e.title,
            organization: e.organization,
            type: e.type,
            dateRange: e.endDate ? `${e.startDate} – ${e.endDate}` : e.startDate,
            description: e.description,
            certificateRef: e.certificateRef,
            certificateUrl: e.certificateUrl,
          }))}
        />
      </section>

      {/* 5. Achievements & Proof (published items from admin only) */}
      <AchievementsSection achievements={achievements} />

      {/* 6. Navojit Technologies Card */}
      <section
        id="navojit"
        aria-labelledby="navojit-card-heading"
        className="mx-auto max-w-280 scroll-mt-28 border-t border-border px-4 py-12 sm:px-6"
      >
        <FadeIn>
          <div className="surface-card flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
                <Building2 className="h-4 w-4" />
                <span>Independent Practice</span>
              </div>
              <h2
                id="navojit-card-heading"
                className="text-xl font-bold text-foreground sm:text-2xl"
              >
                {setting.navojitTitle}
              </h2>
              <p className="prose-measure text-sm text-muted sm:text-base">
                {setting.navojitText}
              </p>
            </div>
            <Button asChild variant="secondary" className="shrink-0">
              <Link href="/about#navojit">
                <span>Read details</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </FadeIn>
      </section>

      {/* 6. Latest Writing (rendered only when published posts exist) */}
      {latestPosts.length > 0 && (
        <section
          aria-labelledby="latest-writing-heading"
          className="mx-auto max-w-280 border-t border-border px-4 py-16 sm:px-6"
        >
          <SectionHeader
            id="latest-writing-heading"
            eyebrow="Writing"
            title="Latest Posts"
            action={
              <Button asChild variant="secondary" size="sm">
                <Link href="/blog">All posts</Link>
              </Button>
            }
            className="mb-8"
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {latestPosts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="surface-card flex flex-col justify-between space-y-3 p-5"
              >
                <div className="space-y-2">
                  <p className="font-mono text-xs text-muted">
                    {post.publishedAt
                      ? new Date(post.publishedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "2-digit",
                          year: "numeric",
                        })
                      : ""}{" "}
                    &middot; {post.readTime} min read
                  </p>
                  <h3 className="text-base font-bold text-foreground">
                    {post.title}
                  </h3>
                  {post.summary && (
                    <p className="text-sm text-muted line-clamp-2">
                      {post.summary}
                    </p>
                  )}
                </div>
                <span className="text-xs font-semibold text-primary">
                  Read article &rarr;
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 8. Contact CTA + Form */}
      <section
        id="contact"
        aria-labelledby="contact-cta-heading"
        className="mx-auto max-w-280 scroll-mt-28 border-t border-border px-4 py-16 sm:px-6"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.3fr]">
          <div className="space-y-4">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              Contact
            </p>
            <h2
              id="contact-cta-heading"
              className="text-2xl font-bold tracking-tight sm:text-3xl"
            >
              Let&apos;s connect
            </h2>
            <p className="prose-measure text-sm text-muted sm:text-base">
              Looking for backend or full-stack internship opportunities. Send a
              message here or reach out directly via email.
            </p>
            <p className="font-mono text-xs text-muted">
              Location: Ahmedabad, Gujarat, India
            </p>
          </div>

          <ContactForm contactEmail={setting.contactEmail} />
        </div>
      </section>

      <Footer
        footerText={setting.footerText}
        githubUrl={setting.githubUrl}
        linkedinUrl={setting.linkedinUrl}
        contactEmail={setting.contactEmail}
      />
    </>
  );
}
