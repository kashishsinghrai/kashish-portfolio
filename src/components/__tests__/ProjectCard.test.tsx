// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProjectCard } from "@/components/ProjectCard";

vi.mock("next/image", () => ({
  default: function MockImage({
    alt,
    src,
  }: {
    alt: string;
    src: string;
  }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} src={src} />;
  },
}));

describe("ProjectCard", () => {
  it("renders title, summary, tags, and live/github links", () => {
    render(
      <ProjectCard
        project={{
          slug: "navojit-auth-universe",
          title: "Navojit Auth Universe",
          summary: "Authentication engine built with Flutter and Rust.",
          tags: ["Flutter", "Rust", "JWT"],
          githubUrl: "https://github.com/kashishsinghrai/navojit-auth-universe",
          liveUrl: "https://kashishsinghrai.vercel.app",
          year: "2026",
          featured: true,
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Navojit Auth Universe" }),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: /Preview Navojit Auth Universe/i }).getAttribute("href"),
    ).toBe("/projects/navojit-auth-universe");
    expect(screen.getByText("Featured")).toBeDefined();
    expect(screen.getByText("Flutter")).toBeDefined();
    expect(screen.getByText("Rust")).toBeDefined();
    expect(screen.getByText("JWT")).toBeDefined();
    expect(
      screen.getByRole("link", { name: /Case study/i }).getAttribute("href"),
    ).toBe("/projects/navojit-auth-universe");
  });
});
