"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Monitor } from "lucide-react";

const ORDER = ["dark", "light", "system"] as const;
const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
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

  const current = (ORDER.includes(theme as (typeof ORDER)[number])
    ? theme
    : "dark") as (typeof ORDER)[number];
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];

  const Icon =
    current === "dark" ? Moon : current === "light" ? Sun : Monitor;

  const label = `Theme: ${current}. Switch to ${next}`;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-foreground cursor-pointer"
    >
      <Icon className="h-4 w-4" />
      <span className="hidden sm:inline capitalize">{current}</span>
    </button>
  );
}
