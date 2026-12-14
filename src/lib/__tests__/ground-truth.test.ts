import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../../..");

const DISALLOWED_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "legacy email", regex: /kashishsingh124356@gmail\.com/i },
  { label: "banned role title", regex: /\bsoftware architect\b/i },
  { label: "banned CEO wording", regex: /\bFounder & CEO\b/i },
  { label: "banned hype wording", regex: /\benterprise-grade\b/i },
  { label: "banned superlative world-class", regex: /\bworld-class\b/i },
  { label: "banned superlative revolutionary", regex: /\brevolutionary\b/i },
  { label: "banned claim zero vulnerabilities", regex: /\bzero vulnerabilities\b/i },
];

const IGNORE_FILES = new Set([
  path.normalize("src/lib/__tests__/ground-truth.test.ts"),
  path.normalize("docs/AUDIT.md"),
  path.normalize("docs/DECISIONS.md"),
  path.normalize("content/snapshot.json"),
]);

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (entry === "node_modules" || entry === ".next" || entry === ".git") {
      continue;
    }
    const st = statSync(full);
    if (st.isDirectory()) {
      walkFiles(full, acc);
    } else if (/\.(ts|tsx|json|md)$/.test(entry)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("Content & ground-truth policy checks", () => {
  it("contains zero disallowed copy or legacy email across src/", () => {
    const files = walkFiles(path.join(ROOT, "src"));
    const violations: string[] = [];

    for (const file of files) {
      const rel = path.normalize(path.relative(ROOT, file));
      if (
        IGNORE_FILES.has(rel) ||
        rel.includes(`${path.sep}__tests__${path.sep}`)
      ) {
        continue;
      }
      const text = readFileSync(file, "utf-8");
      for (const rule of DISALLOWED_PATTERNS) {
        if (rule.regex.test(text)) {
          violations.push(`${rel}: matched ${rule.label}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("keeps content/snapshot.json and README.md free of old email and banned hype words", () => {
    const targets = [
      readFileSync(path.join(ROOT, "content", "snapshot.json"), "utf-8"),
      readFileSync(path.join(ROOT, "README.md"), "utf-8"),
    ];
    for (const content of targets) {
      for (const rule of DISALLOWED_PATTERNS) {
        expect(content).not.toMatch(rule.regex);
      }
    }
  });
});
