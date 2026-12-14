import type { Metadata } from "next";
import { Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TechPill } from "@/components/ui/TechPill";
import Footer from "@/components/Footer/Footer";
import {
  getPublicExperiences,
  getPublicProjects,
  getPublicSetting,
  getPublicSkillCategories,
} from "@/lib/content";

export const metadata: Metadata = {
  title: "Resume",
  description: "View or download the resume of Kashish Singh.",
  alternates: { canonical: "/resume" },
};

export default async function ResumePage() {
  const [setting, experiences, skillCategories, projects] = await Promise.all([
    getPublicSetting(),
    getPublicExperiences(),
    getPublicSkillCategories(),
    getPublicProjects(false),
  ]);

  const filename = setting.resumeFilename || "Kashish_Singh_Resume.pdf";

  return (
    <>
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              Resume
            </p>
            <h1>Curriculum Vitae</h1>
            <p className="text-sm text-muted">
              B.Tech CSE &apos;28, Rai University &middot; Backend &amp; Full-Stack
              Developer
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button asChild variant="secondary" size="md">
              <a href="/api/resume" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                <span>Open PDF</span>
              </a>
            </Button>
            <Button asChild size="md">
              <a href="/api/resume?download=1" download={filename}>
                <Download className="h-4 w-4" />
                <span>Download PDF</span>
              </a>
            </Button>
          </div>
        </div>

        <div className="surface-card overflow-hidden p-2">
          <iframe
            src="/api/resume"
            title="Kashish Singh Resume PDF"
            className="h-[68vh] w-full rounded-xl bg-elevated"
          />
        </div>

        <section className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="surface-card space-y-4 p-6">
            <h2 className="text-lg font-bold">Education &amp; Training</h2>
            <ul className="space-y-3 text-sm">
              {experiences.map((exp) => (
                <li key={exp.id} className="space-y-0.5">
                  <p className="font-semibold text-foreground">{exp.title}</p>
                  <p className="text-xs text-primary">
                    {exp.organization} &middot;{" "}
                    {[exp.startDate, exp.endDate].filter(Boolean).join(" – ")}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="surface-card space-y-4 p-6">
            <h2 className="text-lg font-bold">Selected Projects &amp; Stack</h2>
            <ul className="space-y-2 text-sm text-muted">
              {projects.slice(0, 3).map((proj) => (
                <li key={proj.id}>
                  <span className="font-semibold text-foreground">
                    {proj.title}:
                  </span>{" "}
                  {proj.summary}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {skillCategories
                .flatMap((c) => c.skills)
                .slice(0, 12)
                .map((s) => (
                  <TechPill key={s.id}>{s.name}</TechPill>
                ))}
            </div>
          </div>
        </section>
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
