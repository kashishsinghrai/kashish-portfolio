"use client";

import * as React from "react";

const DEFAULT_ROLES = [
  "Backend-focused developer",
  "Full-stack developer",
  "Flutter developer",
] as const;

export function RotatingRole({
  roles = DEFAULT_ROLES,
}: {
  roles?: readonly string[];
}) {
  const safeRoles = roles.length > 0 ? roles : DEFAULT_ROLES;
  const [index, setIndex] = React.useState(0);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = () => setReducedMotion(mq.matches);
    updateMotionPreference();

    mq.addEventListener("change", updateMotionPreference);
    return () => mq.removeEventListener("change", updateMotionPreference);
  }, []);

  React.useEffect(() => {
    if (reducedMotion || safeRoles.length <= 1) return;

    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % safeRoles.length);
    }, 2800);

    return () => window.clearInterval(id);
  }, [reducedMotion, safeRoles.length]);

  const currentRole = reducedMotion ? safeRoles[0] : safeRoles[index];

  return (
    <div className="flex items-center gap-2.5 font-mono text-sm font-medium text-primary sm:text-base">
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary"
      >
        &gt;_
      </span>
      <span className="sr-only">
        Backend-focused developer, Full-stack developer, and Flutter developer
      </span>
      <span
        aria-hidden="true"
        key={currentRole}
        data-testid="rotating-role"
        className={reducedMotion ? undefined : "role-fade-in"}
      >
        {currentRole}
      </span>
    </div>
  );
}
