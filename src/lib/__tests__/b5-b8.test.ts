import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  hasPlaceholderTodo,
  isValidUploadedResumeUrl,
  LEGACY_PLACEHOLDER_RESUME,
  sanitizeProjectForPublic,
} from "@/lib/public-filters";
import {
  buildDefaultSnapshot,
  GROUND_TRUTH_PROJECTS,
  GROUND_TRUTH_SETTING,
} from "@/lib/seed-data";

const ROOT = path.resolve(import.meta.dirname, "../../..");

describe("B5 & B8 placeholder filtering and resume safeguards", () => {
  it("treats projects containing TODO in title/summary/longDescription as hidden (B5)", () => {
    const draftProject = GROUND_TRUTH_PROJECTS.find((p) => p.slug === "gradlink");
    expect(draftProject).toBeDefined();

    // Even if status were flipped to PUBLISHED while TODO text remained, filter hides it.
    const forcedPublished = { ...draftProject!, status: "PUBLISHED" as const };
    expect(sanitizeProjectForPublic(forcedPublished)).toBeNull();
  });

  it("strips optional case-study fields containing TODO while preserving clean published projects (B5)", () => {
    const clean = GROUND_TRUTH_PROJECTS.find(
      (p) => p.slug === "developer-portfolio-cms",
    )!;
    const withTodoCaseStudy = {
      ...clean,
      problem: "TODO: owner to fill",
      results: "Measured 98% Lighthouse locally.",
    };
    const sanitized = sanitizeProjectForPublic(withTodoCaseStudy);
    expect(sanitized).not.toBeNull();
    expect(sanitized?.problem).toBeNull();
    expect(sanitized?.results).toBe("Measured 98% Lighthouse locally.");
  });

  it("has zero TODO markers across published items in seed defaults and committed snapshot (B5)", () => {
    const checkSnapshot = (snap: ReturnType<typeof buildDefaultSnapshot>) => {
      for (const p of snap.projects) {
        if (p.status !== "PUBLISHED") continue;
        expect(hasPlaceholderTodo(p.title)).toBe(false);
        expect(hasPlaceholderTodo(p.summary)).toBe(false);
        expect(hasPlaceholderTodo(p.longDescription)).toBe(false);
        expect(hasPlaceholderTodo(p.role)).toBe(false);
        expect(hasPlaceholderTodo(p.problem)).toBe(false);
        expect(hasPlaceholderTodo(p.approach)).toBe(false);
        expect(hasPlaceholderTodo(p.challenges)).toBe(false);
        expect(hasPlaceholderTodo(p.results)).toBe(false);
      }
      for (const e of snap.experiences) {
        if (e.status !== "PUBLISHED") continue;
        expect(hasPlaceholderTodo(e.title)).toBe(false);
        expect(hasPlaceholderTodo(e.description)).toBe(false);
      }
      for (const a of snap.achievements) {
        if (a.status !== "PUBLISHED") continue;
        expect(hasPlaceholderTodo(a.title)).toBe(false);
        expect(hasPlaceholderTodo(a.description)).toBe(false);
      }
    };

    checkSnapshot(buildDefaultSnapshot());
    const committed = JSON.parse(
      readFileSync(path.join(ROOT, "content", "snapshot.json"), "utf-8"),
    ) as ReturnType<typeof buildDefaultSnapshot>;
    checkSnapshot(committed);
  });

  it("rejects empty or legacy placeholder resume URLs and accepts uploaded PDFs (B8)", () => {
    expect(isValidUploadedResumeUrl("")).toBe(false);
    expect(isValidUploadedResumeUrl(null)).toBe(false);
    expect(isValidUploadedResumeUrl(undefined)).toBe(false);
    expect(isValidUploadedResumeUrl(LEGACY_PLACEHOLDER_RESUME)).toBe(false);
    expect(GROUND_TRUTH_SETTING.resumeUrl).toBe("");
    expect(existsSync(path.join(ROOT, "public", "Kashish_Singh_Resume.pdf"))).toBe(
      false,
    );

    expect(isValidUploadedResumeUrl("/uploads/resume-2026.pdf")).toBe(true);
    expect(
      isValidUploadedResumeUrl(
        "https://res.cloudinary.com/demo/raw/upload/resume.pdf",
      ),
    ).toBe(true);
  });

  it("keeps FadeIn reveal visible at opacity 1 by default (B4)", () => {
    const fadeInSource = readFileSync(
      path.join(ROOT, "src", "components", "FadeIn.tsx"),
      "utf-8",
    );
    const globalsSource = readFileSync(
      path.join(ROOT, "src", "app", "globals.css"),
      "utf-8",
    );
    expect(fadeInSource).not.toMatch(/opacity:\s*0\b/);
    expect(fadeInSource).not.toContain("whileInView");
    expect(globalsSource).toMatch(/\.reveal-visible\s*\{[^}]*opacity:\s*1/);
  });
});
