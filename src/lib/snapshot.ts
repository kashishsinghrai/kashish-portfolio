import { readFileSync } from "node:fs";
import defaultSnapshotJson from "../../content/snapshot.json";
import { buildDefaultSnapshot, type PortfolioSnapshot } from "@/lib/seed-data";

function normalizeSnapshot(parsed: Partial<PortfolioSnapshot>): PortfolioSnapshot {
  const fallback = buildDefaultSnapshot();
  return {
    generatedAt: parsed.generatedAt ?? fallback.generatedAt,
    setting: { ...fallback.setting, ...(parsed.setting ?? {}) },
    projects: Array.isArray(parsed.projects)
      ? parsed.projects
      : fallback.projects,
    skillCategories: Array.isArray(parsed.skillCategories)
      ? parsed.skillCategories
      : fallback.skillCategories,
    experiences: Array.isArray(parsed.experiences)
      ? parsed.experiences
      : fallback.experiences,
    achievements: Array.isArray(parsed.achievements)
      ? parsed.achievements
      : fallback.achievements,
    posts: Array.isArray(parsed.posts) ? parsed.posts : fallback.posts,
  };
}

export function readSnapshot(customPath?: string): PortfolioSnapshot {
  if (!customPath) {
    return normalizeSnapshot(defaultSnapshotJson as Partial<PortfolioSnapshot>);
  }
  try {
    const raw = readFileSync(customPath, "utf-8");
    return normalizeSnapshot(JSON.parse(raw) as Partial<PortfolioSnapshot>);
  } catch {
    return buildDefaultSnapshot();
  }
}
