import { afterEach, beforeEach, describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { resetEnvCacheForTests } from "@/lib/env";
import { buildHomeJsonLd, collectProfileSameAs } from "@/lib/seo";
import {
  GROUND_TRUTH_SETTING,
  GROUND_TRUTH_SKILL_CATEGORIES,
} from "@/lib/seed-data";

describe("SEO metadata, JSON-LD, and robots configuration", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetEnvCacheForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCacheForTests();
  });

  it("builds Person + WebSite JSON-LD with Kashish Singh display name, alternateName, knowsAbout, and dynamic sameAs", () => {
    const ld = buildHomeJsonLd({
      siteUrl: "https://kashishsinghrai.vercel.app",
      setting: {
        ...GROUND_TRUTH_SETTING,
        navojitText:
          "Navojit Technologies (https://navojit.com), my Udyam-registered sole proprietorship.",
      },
      skillCategories: GROUND_TRUTH_SKILL_CATEGORIES,
    });

    const graph = ld["@graph"];
    expect(graph).toHaveLength(2);

    const person = graph[0];
    expect(person["@type"]).toBe("Person");
    expect(person.name).toBe("Kashish Singh");
    expect(person.alternateName).toEqual(["Kashish Singh Rai"]);
    expect(person.url).toBe("https://kashishsinghrai.vercel.app");
    expect(person.jobTitle).toContain("Software Engineer");
    expect(person.knowsAbout).toEqual(
      expect.arrayContaining([
        "Node.js",
        "TypeScript",
        "Next.js",
        "PostgreSQL",
        "Python",
        "Flutter",
      ]),
    );
    expect(person.sameAs).toEqual([
      "https://github.com/kashishsinghrai",
      "https://www.linkedin.com/in/kashishsinghrai",
      "https://kashishsinghrai.vercel.app",
      "https://navojit.com",
    ]);

    const website = graph[1];
    expect(website["@type"]).toBe("WebSite");
    expect(website.name).toBe("Kashish Singh Portfolio");
    expect(website.url).toBe("https://kashishsinghrai.vercel.app");
  });

  it("deduplicates sameAs URLs safely and ignores invalid URLs", () => {
    const links = collectProfileSameAs({
      githubUrl: "https://github.com/kashishsinghrai",
      linkedinUrl: "https://github.com/kashishsinghrai",
      siteUrl: "not-a-valid-url",
      navojitText: "Visit https://navojit.com.",
    });

    expect(links).toEqual([
      "https://github.com/kashishsinghrai",
      "https://navojit.com",
    ]);
  });

  it("configures robots.ts with NEXT_PUBLIC_SITE_URL and disallows /admin and /api", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://portfolio.example.com/";
    resetEnvCacheForTests();

    const cfg = robots();
    expect(cfg.sitemap).toBe("https://portfolio.example.com/sitemap.xml");
    expect(cfg.rules).toEqual([
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api"],
      },
    ]);
  });
});
