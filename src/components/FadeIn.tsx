"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * CSS-first scroll settle reveal.
 * Always renders at opacity: 1 in SSR HTML, when JS is disabled, and in full-page captures.
 */
export function FadeIn({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [settled, setSettled] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setSettled(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.05 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delay > 0 ? { animationDelay: `${Math.round(delay * 1000)}ms` } : undefined}
      className={cn("reveal-visible", settled && "reveal-settled", className)}
    >
      {children}
    </div>
  );
}
