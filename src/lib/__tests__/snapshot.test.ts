import { describe, it, expect } from "vitest";
import path from "node:path";
import { readSnapshot } from "@/lib/snapshot";

describe("content snapshot fallback", () => {
  it("loads content/snapshot.json with verified ground-truth facts", () => {
    const snap = readSnapshot(
      path.join(process.cwd(), "content", "snapshot.json"),
    );
    expect(snap.setting.contactEmail).toBe("kashishsingh.tech@gmail.com");
    expect(snap.projects.length).toBeGreaterThanOrEqual(5);
    expect(snap.skillCategories.length).toBe(6);
    expect(snap.experiences.length).toBe(3);

    // Ensure unconfirmed achievements stay DRAFT in ground truth snapshot
    const publishedAchievements = snap.achievements.filter(
      (a) => a.status === "PUBLISHED",
    );
    expect(publishedAchievements.length).toBe(0);

    // Guard against banned marketing phrases or leaked old email
    const serialized = JSON.stringify(snap).toLowerCase();
    expect(serialized).not.toContain("kashishsingh124356@gmail.com");
    expect(serialized).not.toContain("software architect");
    expect(serialized).not.toContain("enterprise-grade");
    expect(serialized).not.toContain("world-class");
    expect(serialized).not.toContain("zero vulnerabilities");
  });

  it("falls back cleanly when snapshot path does not exist", () => {
    const snap = readSnapshot(path.join(process.cwd(), "nonexistent.json"));
    expect(snap.setting.heroHeading).toBe("Hi, I'm Kashish Singh.");
    expect(snap.projects.length).toBeGreaterThanOrEqual(5);
  });
});
