"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <button
        type="button"
        aria-label="Toggle theme"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-muted"
      >
        <Moon className="h-4 w-4" />
      </button>
    );
  }

  const current = resolvedTheme === "light" ? "light" : "dark";
  const next = current === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode (currently ${current})`;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={label}
      aria-pressed={current === "dark"}
      title={label}
      data-testid="theme-toggle"
      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-foreground cursor-pointer"
    >
      {current === "dark" ? (
        <Moon className="h-4 w-4" />
      ) : (
        <Sun className="h-4 w-4" />
      )}
      <span className="hidden sm:inline capitalize">{current}</span>
    </button>
  );
}
