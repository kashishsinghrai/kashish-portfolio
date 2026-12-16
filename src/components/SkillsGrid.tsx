"use client";

import * as React from "react";
import { FadeIn } from "@/components/FadeIn";
import { SkillIcon } from "@/components/SkillIcon";
import { cn } from "@/lib/utils";
import type { SnapshotSkillCategory } from "@/lib/seed-data";

const LEVEL_META = {
  CORE: {
    label: "Core",
    dotClass: "bg-primary",
    pillClass: "border-primary/30 bg-primary/10 text-primary",
  },
  COMFORTABLE: {
    label: "Comfortable",
    dotClass: "bg-accent",
    pillClass: "border-accent/30 bg-accent/10 text-accent",
  },
  LEARNING: {
    label: "Learning",
    dotClass: "bg-muted",
    pillClass: "border-border bg-elevated text-muted",
  },
} as const;

export function SkillsGrid({
  categories,
}: {
  categories: SnapshotSkillCategory[];
}) {
  const [selectedSkillId, setSelectedSkillId] = React.useState<string | null>(
    null,
  );

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {categories.map((category, idx) => (
        <FadeIn key={category.id} delay={idx * 0.04}>
          <div className="surface-card flex h-full flex-col space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                {category.name}
              </h3>
              <span className="font-mono text-[11px] text-muted">
                {category.skills.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {category.skills.map((skill) => {
                const meta = LEVEL_META[skill.level];
                const isSelected = selectedSkillId === skill.id;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${skill.name} — ${meta.label}`}
                    data-testid={`skill-tile-${skill.id}`}
                    data-revealed={isSelected ? "true" : "false"}
                    onClick={() =>
                      setSelectedSkillId((prev) =>
                        prev === skill.id ? null : skill.id,
                      )
                    }
                    className={cn(
                      "skill-tile group relative flex flex-col justify-between gap-2 rounded-xl border border-border bg-elevated/45 p-3 text-left transition-colors hover:border-primary/35 hover:bg-elevated cursor-pointer",
                      isSelected && "border-primary/45 bg-elevated",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-primary transition-colors group-hover:text-accent">
                        <SkillIcon name={skill.name} className="h-3.5 w-3.5" />
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-1.5 w-1.5 rounded-full transition-opacity",
                          meta.dotClass,
                          isSelected ? "opacity-0" : "group-hover:opacity-0 group-focus-visible:opacity-0",
                        )}
                      />
                    </div>

                    <div className="space-y-1">
                      <span className="block text-xs font-semibold text-foreground sm:text-sm">
                        {skill.name}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium transition-all duration-150",
                          meta.pillClass,
                          isSelected
                            ? "opacity-100 translate-y-0"
                            : "opacity-0 translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0",
                        )}
                      >
                        {meta.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </FadeIn>
      ))}
    </div>
  );
}
