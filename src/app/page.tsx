import Hero from "@/components/Hero/Hero";
import Footer from "@/components/Footer/Footer";
import { ProjectCard } from "@/components/ProjectCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TechPill } from "@/components/ui/TechPill";
import { Button } from "@/components/ui/Button";
import Link from "next/link";

const previewProjects = [
  {
    title: "Developer Portfolio & CMS",
    summary:
      "Full-stack portfolio and private admin CMS built with Next.js 16, TypeScript, Prisma, and PostgreSQL.",
    tags: ["Next.js", "TypeScript", "Prisma", "PostgreSQL", "Tailwind CSS"],
    githubUrl: "https://github.com/kashishsinghrai/kashish-portfolio",
    liveUrl: "https://kashishsinghrai.vercel.app",
    year: "2026",
    featured: true,
  },
  {
    title: "Navojit Auth Universe",
    summary:
      "Authentication engine built with Flutter and Rust supporting JWT-based auth workflows.",
    tags: ["Flutter", "Rust", "JWT"],
    githubUrl: "https://github.com/kashishsinghrai/navojit-auth-universe",
    year: "2026",
    featured: true,
  },
  {
    title: "Service Connect",
    summary:
      "Flutter mobile application paired with a Node.js backend (TODO: owner to fill).",
    tags: ["Flutter", "Node.js"],
    year: "2026",
    featured: true,
  },
];

const coreSkills = [
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "Express",
  "REST APIs",
  "JWT",
  "Argon2",
  "PostgreSQL",
  "MongoDB",
  "Prisma",
  "Flutter",
  "Dart",
  "Tailwind CSS",
  "Python",
  "C",
  "Git",
];

export default function HomePage() {
  return (
    <>
      <Hero />

      <section className="mx-auto max-w-[1120px] px-4 py-16 sm:px-6">
        <SectionHeader
          eyebrow="Selected Work"
          title="Featured Projects"
          subtitle="Projects across backend APIs, authentication, web applications, and mobile development."
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/projects">All projects</Link>
            </Button>
          }
          className="mb-8"
        />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {previewProjects.map((project) => (
            <ProjectCard key={project.title} project={project} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] border-t border-border px-4 py-14 sm:px-6">
        <SectionHeader
          eyebrow="Stack"
          title="Technologies"
          subtitle="Core languages, frameworks, and tools used in recent work."
          className="mb-6"
        />
        <div className="flex flex-wrap gap-2">
          {coreSkills.map((skill) => (
            <TechPill key={skill}>{skill}</TechPill>
          ))}
        </div>
      </section>

      <Footer />
    </>
  );
}
