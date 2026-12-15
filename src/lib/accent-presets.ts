export type AccentPresetId =
  | "blue-teal"
  | "indigo-cyan"
  | "emerald-sky"
  | "amber-teal"
  | "violet-pink"
  | "rose-blue";

export interface AccentPaletteTokens {
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
}

export interface AccentPreset {
  id: AccentPresetId;
  label: string;
  light: AccentPaletteTokens;
  dark: AccentPaletteTokens;
}

export const ACCENT_STORAGE_KEY = "ks-accent";
export const ACCENT_CHANGE_EVENT = "ks-accent-change";
export const DEFAULT_ACCENT_PRESET: AccentPresetId = "blue-teal";

/**
 * Six curated accent palettes keeping WCAG AA contrast (>= 4.5:1) against both
 * dark (#070B14 / #0E1424) and light (#F7F9FC / #FFFFFF) surfaces and buttons.
 */
export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: "blue-teal",
    label: "Blue & Teal",
    light: {
      primary: "#185ABE",
      primaryForeground: "#FFFFFF",
      accent: "#0F766E",
      accentForeground: "#FFFFFF",
    },
    dark: {
      primary: "#4C8DFF",
      primaryForeground: "#070B14",
      accent: "#2DD4BF",
      accentForeground: "#070B14",
    },
  },
  {
    id: "indigo-cyan",
    label: "Indigo & Cyan",
    light: {
      primary: "#4338CA",
      primaryForeground: "#FFFFFF",
      accent: "#0E7490",
      accentForeground: "#FFFFFF",
    },
    dark: {
      primary: "#818CF8",
      primaryForeground: "#070B14",
      accent: "#22D3EE",
      accentForeground: "#070B14",
    },
  },
  {
    id: "emerald-sky",
    label: "Emerald & Sky",
    light: {
      primary: "#047857",
      primaryForeground: "#FFFFFF",
      accent: "#0369A1",
      accentForeground: "#FFFFFF",
    },
    dark: {
      primary: "#34D399",
      primaryForeground: "#070B14",
      accent: "#38BDF8",
      accentForeground: "#070B14",
    },
  },
  {
    id: "amber-teal",
    label: "Amber & Teal",
    light: {
      primary: "#9A3412",
      primaryForeground: "#FFFFFF",
      accent: "#0F766E",
      accentForeground: "#FFFFFF",
    },
    dark: {
      primary: "#FBBF24",
      primaryForeground: "#070B14",
      accent: "#2DD4BF",
      accentForeground: "#070B14",
    },
  },
  {
    id: "violet-pink",
    label: "Violet & Rose",
    light: {
      primary: "#6D28D9",
      primaryForeground: "#FFFFFF",
      accent: "#BE185D",
      accentForeground: "#FFFFFF",
    },
    dark: {
      primary: "#A78BFA",
      primaryForeground: "#070B14",
      accent: "#F472B6",
      accentForeground: "#070B14",
    },
  },
  {
    id: "rose-blue",
    label: "Crimson & Blue",
    light: {
      primary: "#BE123C",
      primaryForeground: "#FFFFFF",
      accent: "#1D4ED8",
      accentForeground: "#FFFFFF",
    },
    dark: {
      primary: "#FB7185",
      primaryForeground: "#070B14",
      accent: "#60A5FA",
      accentForeground: "#070B14",
    },
  },
];

export const ACCENT_PRESET_IDS = new Set<string>(
  ACCENT_PRESETS.map((preset) => preset.id),
);

export function isValidAccentPreset(
  value: string | null | undefined,
): value is AccentPresetId {
  return Boolean(value && ACCENT_PRESET_IDS.has(value));
}

export function buildAccentInitScript(): string {
  const allowed = JSON.stringify(ACCENT_PRESETS.map((p) => p.id));
  return `(function(){try{var k=${JSON.stringify(ACCENT_STORAGE_KEY)};var v=localStorage.getItem(k);var a=${allowed};if(v&&a.indexOf(v)!==-1){document.documentElement.setAttribute("data-accent",v);}}catch(e){}})();`;
}

export function readClientAccentPreset(): AccentPresetId {
  if (typeof window === "undefined") return DEFAULT_ACCENT_PRESET;
  try {
    const attr = document.documentElement.getAttribute("data-accent");
    if (isValidAccentPreset(attr)) return attr;
    const stored = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (isValidAccentPreset(stored)) return stored;
  } catch {
    // Ignore storage access errors in restricted browsers
  }
  return DEFAULT_ACCENT_PRESET;
}

export function applyClientAccentPreset(id: AccentPresetId): void {
  if (typeof document !== "undefined") {
    if (id === DEFAULT_ACCENT_PRESET) {
      document.documentElement.removeAttribute("data-accent");
    } else {
      document.documentElement.setAttribute("data-accent", id);
    }
  }
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, id);
    } catch {
      // Ignore storage access errors
    }
    window.dispatchEvent(new Event(ACCENT_CHANGE_EVENT));
  }
}
