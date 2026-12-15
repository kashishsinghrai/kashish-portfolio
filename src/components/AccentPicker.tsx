"use client";

import * as React from "react";
import { Check, Palette } from "lucide-react";
import { useTheme } from "next-themes";
import {
  ACCENT_CHANGE_EVENT,
  ACCENT_PRESETS,
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT_PRESET,
  applyClientAccentPreset,
  readClientAccentPreset,
  type AccentPresetId,
} from "@/lib/accent-presets";
import { cn } from "@/lib/utils";

function subscribeAccent(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === ACCENT_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener(ACCENT_CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(ACCENT_CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function AccentPicker() {
  const { resolvedTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const activePreset = React.useSyncExternalStore<AccentPresetId>(
    subscribeAccent,
    readClientAccentPreset,
    () => DEFAULT_ACCENT_PRESET,
  );
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selectPreset = (id: AccentPresetId) => {
    applyClientAccentPreset(id);
    setOpen(false);
  };

  const mode = resolvedTheme === "light" ? "light" : "dark";
  const currentPreset =
    ACCENT_PRESETS.find((p) => p.id === activePreset) ?? ACCENT_PRESETS[0]!;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Accent color (${currentPreset.label})`}
        title={`Accent color: ${currentPreset.label}`}
        data-testid="accent-picker-trigger"
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-foreground cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="h-3 w-3 rounded-full border border-border"
          style={{
            background: `linear-gradient(135deg, ${currentPreset[mode].primary}, ${currentPreset[mode].accent})`,
          }}
        />
        <Palette className="h-4 w-4 sm:hidden" />
        <span className="hidden lg:inline">Accent</span>
      </button>

      {open && (
        <div
          role="radiogroup"
          aria-label="Choose accent color preset"
          data-testid="accent-picker-menu"
          className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-border bg-surface p-2.5 shadow-xl"
        >
          <p className="px-2 pb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
            Accent palette
          </p>
          <div className="space-y-1">
            {ACCENT_PRESETS.map((preset) => {
              const selected = preset.id === activePreset;
              const colors = preset[mode];
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`accent-option-${preset.id}`}
                  onClick={() => selectPreset(preset.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                    selected
                      ? "bg-elevated text-foreground"
                      : "text-muted hover:bg-elevated/70 hover:text-foreground",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-4 w-4 shrink-0 rounded-full border border-border"
                      style={{
                        background: `linear-gradient(135deg, ${colors.primary}, ${colors.accent})`,
                      }}
                    />
                    <span>{preset.label}</span>
                  </span>
                  {selected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
