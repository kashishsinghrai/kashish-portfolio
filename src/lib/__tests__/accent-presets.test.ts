import { describe, expect, it } from "vitest";
import { ACCENT_PRESETS } from "@/lib/accent-presets";

function srgbToLinear(channel: number): number {
  const v = channel / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (
    0.2126 * srgbToLinear(r) +
    0.7152 * srgbToLinear(g) +
    0.0722 * srgbToLinear(b)
  );
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Accent color presets WCAG AA verification", () => {
  it("provides exactly 6 presets defaulting to blue-teal", () => {
    expect(ACCENT_PRESETS).toHaveLength(6);
    expect(ACCENT_PRESETS[0]?.id).toBe("blue-teal");
  });

  it("maintains >= 4.5:1 AA contrast across backgrounds, surfaces, and button foregrounds", () => {
    for (const preset of ACCENT_PRESETS) {
      // Light background (#F7F9FC) & surface (#FFFFFF)
      expect(contrastRatio(preset.light.primary, "#F7F9FC")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(preset.light.primary, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(preset.light.accent, "#F7F9FC")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(preset.light.accent, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(preset.light.primary, preset.light.primaryForeground),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(preset.light.accent, preset.light.accentForeground),
      ).toBeGreaterThanOrEqual(4.5);

      // Dark background (#070B14) & surface (#0E1424)
      expect(contrastRatio(preset.dark.primary, "#070B14")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(preset.dark.primary, "#0E1424")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(preset.dark.accent, "#070B14")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(preset.dark.accent, "#0E1424")).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(preset.dark.primary, preset.dark.primaryForeground),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(preset.dark.accent, preset.dark.accentForeground),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
