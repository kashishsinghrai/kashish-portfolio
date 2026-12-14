import type { Metadata } from "next";
import AvatarImage from "@/components/AvatarImage";
import Footer from "@/components/Footer/Footer";
import { TechPill } from "@/components/ui/TechPill";
import { getPublicSetting, getPublicSkillCategories } from "@/lib/content";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Kashish Singh — B.Tech CSE student at Rai University building backend systems, full-stack web apps, and mobile apps.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const [setting, categories] = await Promise.all([
    getPublicSetting(),
    getPublicSkillCategories(),
  ]);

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
              {setting.aboutBio}
            </div>
          </div>

          <div className="w-full max-w-[280px]">
            <AvatarImage src={setting.avatarUrl} />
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
            {setting.aboutFocus.length > 0 && (
              <div className="pt-2">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  Currently learning
                </p>
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
                  {setting.aboutFocus.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section id="navojit" className="surface-card space-y-4 p-6">
            <h2 className="text-xl font-bold">{setting.navojitTitle}</h2>
            <p className="text-sm leading-relaxed text-muted">
              {setting.navojitText}
            </p>
            <div className="pt-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                Contact &amp; Links
              </p>
              <ul className="space-y-2 text-sm text-muted">
                <li>
                  Email:{" "}
                  <a
                    href={`mailto:${setting.contactEmail}`}
                    className="text-primary hover:underline"
                  >
                    {setting.contactEmail}
                  </a>
                </li>
                <li>
                  GitHub:{" "}
                  <a
                    href={setting.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {setting.githubUrl.replace(/^https?:\/\//, "")}
                  </a>
                </li>
                <li>
                  LinkedIn:{" "}
                  <a
                    href={setting.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {setting.linkedinUrl.replace(/^https?:\/\/(www\.)?/, "")}
                  </a>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <section className="mt-8 surface-card space-y-6 p-6">
          <h2 className="text-xl font-bold">Technical Skills</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <div key={cat.id} className="space-y-2.5">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
                  {cat.name}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {cat.skills.map((skill) => (
                    <TechPill key={skill.id}>{skill.name}</TechPill>
                  ))}
                </div>
              </div>
            ))}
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
