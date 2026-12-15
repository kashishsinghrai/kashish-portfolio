"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ScrollSectionItem {
  id: string;
  label: string;
}

export function getHomeSections(hasAchievements: boolean): ScrollSectionItem[] {
  return [
    { id: "featured-projects", label: "Work" },
    { id: "skills", label: "Skills" },
    { id: "experience", label: "Experience" },
    ...(hasAchievements ? [{ id: "achievements", label: "Achievements" }] : []),
    { id: "navojit", label: "Navojit" },
    { id: "contact", label: "Contact" },
  ];
}

export function ScrollSpyNav({
  hasAchievements = false,
}: {
  hasAchievements?: boolean;
}) {
  const sections = React.useMemo(
    () => getHomeSections(hasAchievements),
    [hasAchievements],
  );
  const [activeId, setActiveId] = React.useState<string>("");

  React.useEffect(() => {
    const present = sections.filter((item) =>
      Boolean(document.getElementById(item.id)),
    );
    if (present.length === 0) return;

    const visibleRatios = new Map<string, number>();

    const updateActiveFromState = () => {
      if (window.scrollY < 140) {
        setActiveId("");
        return;
      }

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 48;
      if (nearBottom) {
        const last = present[present.length - 1];
        if (last) {
          setActiveId(last.id);
          return;
        }
      }

      let bestId = "";
      let bestRatio = 0;
      for (const item of present) {
        const ratio = visibleRatios.get(item.id) ?? 0;
        if (ratio > bestRatio) {
          bestRatio = ratio;
          bestId = item.id;
        }
      }
      if (bestId) {
        setActiveId(bestId);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(
            entry.target.id,
            entry.isIntersecting ? entry.intersectionRatio : 0,
          );
        }
        updateActiveFromState();
      },
      {
        rootMargin: "-18% 0px -55% 0px",
        threshold: [0, 0.1, 0.25, 0.5, 0.75],
      },
    );

    for (const item of present) {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    }

    window.addEventListener("scroll", updateActiveFromState, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateActiveFromState);
    };
  }, [sections]);

  return (
    <div className="hidden border-t border-border/70 md:block">
      <nav
        aria-label="Home sections"
        data-testid="scrollspy-nav"
        className="mx-auto flex h-10 max-w-[1120px] items-center gap-1 overflow-x-auto px-4 sm:px-6"
      >
        <span className="mr-2 font-mono text-[11px] uppercase tracking-wider text-muted">
          Sections
        </span>
        {sections.map((section) => {
          const active = activeId === section.id;
          return (
            <a
              key={section.id}
              href={`#${section.id}`}
              onClick={() => setActiveId(section.id)}
              aria-current={active ? "location" : undefined}
              data-active={active ? "true" : "false"}
              className={cn(
                "rounded-md px-2.5 py-1 font-mono text-xs transition-colors whitespace-nowrap",
                active
                  ? "bg-primary/12 font-semibold text-primary"
                  : "text-muted hover:bg-elevated hover:text-foreground",
              )}
            >
              {section.label}
            </a>
          );
        })}
      </nav>
    </div>
  );
}
