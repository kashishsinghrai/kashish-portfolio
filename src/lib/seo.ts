import type { SnapshotSetting, SnapshotSkillCategory } from "@/lib/seed-data";

const DEFAULT_CORE_TOPICS = [
  "Node.js",
  "TypeScript",
  "Next.js",
  "PostgreSQL",
  "Python",
  "Flutter",
  "REST APIs",
  "Express",
  "Prisma",
  "MongoDB",
];

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function collectProfileSameAs(
  setting: Pick<
    SnapshotSetting,
    "githubUrl" | "linkedinUrl" | "siteUrl" | "navojitText"
  >,
): string[] {
  const candidates: string[] = [
    setting.githubUrl,
    setting.linkedinUrl,
    setting.siteUrl,
  ];

  const embeddedUrls = setting.navojitText.match(/https?:\/\/[^\s),;]+/gi) ?? [];
  candidates.push(...embeddedUrls);

  const seen = new Set<string>();
  for (const raw of candidates) {
    const cleaned = raw.trim().replace(/[.,;)]+$/, "");
    if (cleaned && isValidHttpUrl(cleaned)) {
      seen.add(cleaned);
    }
  }
  return Array.from(seen);
}

export function collectKnowsAbout(
  skillCategories: SnapshotSkillCategory[],
): string[] {
  const seen = new Set<string>();
  for (const category of skillCategories) {
    for (const skill of category.skills) {
      const name = skill.name.trim();
      if (name) seen.add(name);
    }
  }
  for (const topic of DEFAULT_CORE_TOPICS) {
    seen.add(topic);
  }
  return Array.from(seen);
}

export function buildHomeJsonLd(input: {
  siteUrl: string;
  setting: SnapshotSetting;
  skillCategories: SnapshotSkillCategory[];
}) {
  const baseUrl = input.siteUrl.replace(/\/+$/, "");
  const avatar = input.setting.avatarUrl.trim() || "/me.jpg";
  const imageUrl = /^https?:\/\//i.test(avatar)
    ? avatar
    : `${baseUrl}${avatar.startsWith("/") ? avatar : `/${avatar}`}`;

  const sameAs = collectProfileSameAs(input.setting);
  const knowsAbout = collectKnowsAbout(input.skillCategories);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${baseUrl}/#person`,
        name: "Kashish Singh",
        alternateName: ["Kashish Singh Rai"],
        url: baseUrl,
        image: imageUrl,
        email: `mailto:${input.setting.contactEmail}`,
        jobTitle: "Software Engineer & Backend Developer",
        description:
          "Backend-focused Full-Stack Software Engineer and B.Tech CSE student (2028) building web applications, REST APIs, and mobile apps.",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Ahmedabad",
          addressRegion: "Gujarat",
          addressCountry: "IN",
        },
        alumniOf: {
          "@type": "CollegeOrUniversity",
          name: "Rai University",
        },
        knowsAbout,
        sameAs,
      },
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        name: "Kashish Singh Portfolio",
        alternateName: ["Kashish Singh"],
        url: baseUrl,
        description:
          "Official developer portfolio of Kashish Singh — Software Engineer and Backend Developer.",
        publisher: {
          "@id": `${baseUrl}/#person`,
        },
        inLanguage: "en",
      },
    ],
  };
}
