"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({
  children,
  defaultTheme = "dark",
}: {
  children: React.ReactNode;
  defaultTheme?: string;
}) {
  const safeDefault =
    defaultTheme === "light" || defaultTheme === "system" ? defaultTheme : "dark";

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme={safeDefault}
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
