export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import AvatarImage from "@/components/AvatarImage";
import Footer from "@/components/Footer/Footer";
import { TechPill } from "@/components/ui/TechPill";
import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Kashish Singh — B.Tech CSE student at Rai University building backend systems, full-stack web apps, and mobile apps.",
  alternates: { canonical: "/about" },
};

const currentLearning = [
  "Python backend development",
  "SQL and relational database design",
  "Data structures and algorithms",
];

const coreTools = [
  "TypeScript",
  "JavaScript",
  "Next.js",
  "Node.js",
  "Express",
  "PostgreSQL",
  "MongoDB",
  "Prisma",
  "Flutter",
  "Dart",
];

export default async function AboutPage() {
  let profile = null;
  if (hasDatabaseUrl()) {
    try {
      profile = await prisma.profile.findFirst();
    } catch {
      profile = null;
    }
  }

  return (
    <>
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 md:py-20">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[1fr_280px] md:items-start">
          <div className="space-y-6">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
              About
            </p>
            <h1>Kashish Singh</h1>
            <div className="prose-measure space-y-4 text-base leading-relaxed text-muted whitespace-pre-wrap">
              {profile?.bio
                ? profile.bio
                : "I am Kashish Singh, a backend-focused full-stack developer based in Ahmedabad, Gujarat, India. I am pursuing a B.Tech in Computer Science and Engineering at Rai University (Jul 2024 – Jul 2028, currently 6th semester) and am open to backend and full-stack internships.\n\nI work across JavaScript, TypeScript, Node.js, Express, Next.js, PostgreSQL, MongoDB, Prisma, and Flutter, focusing on authentication, databases, and clean APIs."}
            </div>
          </div>

          <div className="w-full max-w-[280px]">
            <AvatarImage src={profile?.avatarUrl} />
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="surface-card space-y-4 p-6">
            <h2 className="text-xl font-bold">Education &amp; Focus</h2>
            <p className="text-sm font-semibold text-foreground">
              B.Tech in Computer Science and Engineering — Rai University
            </p>
            <p className="font-mono text-xs text-muted">
              Jul 2024 – Jul 2028 · 6th Semester · Ahmedabad, Gujarat, India
            </p>
            <div className="pt-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                Currently learning
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
                {currentLearning.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </section>

          <section id="navojit" className="surface-card space-y-4 p-6">
            <h2 className="text-xl font-bold">Navojit Technologies</h2>
            <p className="text-sm leading-relaxed text-muted">
              Navojit Technologies is my Udyam-registered sole proprietorship
              (started September 2025) providing web and mobile software
              development services.
            </p>
            <div className="pt-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                Contact &amp; Links
              </p>
              <ul className="space-y-2 text-sm text-muted">
                <li>
                  Email:{" "}
                  <a
                    href="mailto:kashishsingh.tech@gmail.com"
                    className="text-primary hover:underline"
                  >
                    kashishsingh.tech@gmail.com
                  </a>
                </li>
                <li>
                  GitHub:{" "}
                  <a
                    href={profile?.githubUrl || "https://github.com/kashishsinghrai"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    github.com/kashishsinghrai
                  </a>
                </li>
                <li>
                  LinkedIn:{" "}
                  <a
                    href={
                      profile?.linkedinUrl ||
                      "https://www.linkedin.com/in/kashishsinghrai"
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    linkedin.com/in/kashishsinghrai
                  </a>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <section className="mt-8 surface-card space-y-4 p-6">
          <h2 className="text-xl font-bold">Core Stack</h2>
          <div className="flex flex-wrap gap-2">
            {coreTools.map((tool) => (
              <TechPill key={tool}>{tool}</TechPill>
            ))}
          </div>
        </section>
      </div>
      <Footer />
    </>
  );
}
