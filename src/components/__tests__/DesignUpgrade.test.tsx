// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RotatingRole } from "@/components/Hero/RotatingRole";
import { SkillsGrid } from "@/components/SkillsGrid";
import { AchievementsSection } from "@/components/AchievementsSection";
import { GROUND_TRUTH_SKILL_CATEGORIES } from "@/lib/seed-data";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mockMatchMedia(reduced: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion") ? reduced : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("Portfolio UI section and role components", () => {
  it("renders RotatingRole with static screen-reader text and disables animation under reduced motion", () => {
    mockMatchMedia(true);
    render(<RotatingRole />);

    expect(
      screen.getByText(/Backend-focused developer, Full-stack developer, and Flutter developer/i),
    ).toBeDefined();

    const visibleRole = screen.getByTestId("rotating-role");
    expect(visibleRole.textContent).toBe("Backend-focused developer");
    expect(visibleRole.className).not.toContain("role-fade-in");
  });

  it("renders grouped SkillsGrid tiles and toggles level label on tap", () => {
    render(<SkillsGrid categories={GROUND_TRUTH_SKILL_CATEGORIES} />);

    expect(screen.getByText("Languages")).toBeDefined();
    expect(screen.getByText("Backend")).toBeDefined();

    const tsTile = screen.getByTestId("skill-tile-sk-ts");
    expect(tsTile.getAttribute("aria-label")).toBe("TypeScript — Core");
    expect(tsTile.getAttribute("data-revealed")).toBe("false");

    fireEvent.click(tsTile);
    expect(tsTile.getAttribute("aria-pressed")).toBe("true");
    expect(tsTile.getAttribute("data-revealed")).toBe("true");
  });

  it("renders AchievementsSection only when published items exist and links certificate proof URL", () => {
    const { container } = render(<AchievementsSection achievements={[]} />);
    expect(container.firstChild).toBeNull();

    render(
      <AchievementsSection
        achievements={[
          {
            id: "ach-pub-1",
            title: "Verified Achievement",
            issuer: "Example Org",
            year: "2026",
            description: "Confirmed by owner.",
            url: "https://example.com/cert/123",
            status: "PUBLISHED",
            sortOrder: 0,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /Achievements & Proof/i }),
    ).toBeDefined();
    const proofLink = screen.getByRole("link", {
      name: /Verify certificate \/ proof/i,
    });
    expect(proofLink.getAttribute("href")).toBe("https://example.com/cert/123");
  });
});
