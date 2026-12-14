"use client";

export function getClientCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("ks_csrf="));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : "";
}
