import { Award, ExternalLink } from "lucide-react";
import { FadeIn } from "@/components/FadeIn";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { SnapshotAchievement } from "@/lib/seed-data";

export function AchievementsSection({
  achievements,
}: {
  achievements: SnapshotAchievement[];
}) {
  if (achievements.length === 0) return null;

  return (
    <section
      id="achievements"
      aria-labelledby="achievements-heading"
      className="mx-auto max-w-[1120px] scroll-mt-28 border-t border-border px-4 py-16 sm:px-6"
    >
      <SectionHeader
        id="achievements-heading"
        eyebrow="Recognition"
        title="Achievements &amp; Proof"
        subtitle="Verified milestones and credentials published from the admin panel."
        className="mb-8"
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {achievements.map((ach, idx) => (
          <FadeIn key={ach.id} delay={idx * 0.05}>
            <article className="surface-card flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-elevated text-accent">
                    <Award className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-border bg-elevated px-2.5 py-0.5 font-mono text-xs text-muted">
                    {ach.year}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-foreground sm:text-lg">
                    {ach.title}
                  </h3>
                  <p className="text-sm font-medium text-primary">
                    {ach.issuer}
                  </p>
                </div>

                {ach.description && (
                  <p className="text-sm leading-relaxed text-muted">
                    {ach.description}
                  </p>
                )}
              </div>

              {ach.url && (
                <div className="border-t border-border pt-3">
                  <a
                    href={ach.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:underline"
                  >
                    <span>Verify certificate / proof</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </article>
          </FadeIn>
        ))}
      </div>
    </section>
  );
}
