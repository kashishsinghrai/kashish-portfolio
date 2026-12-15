import os from "node:os";
import type { NextConfig } from "next";
import { parseAllowedDevOrigins } from "./src/lib/dev-origins";

const isDev = process.env.NODE_ENV === "development";

function getLocalDevHostnames(): string[] {
  if (!isDev) return [];
  const hosts = ["127.0.0.1"];
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const info of entries ?? []) {
      if (info.family === "IPv4" && info.address) {
        hosts.push(info.address);
      }
    }
  }
  return hosts;
}

const allowedDevOrigins = parseAllowedDevOrigins(
  process.env.DEV_ALLOWED_ORIGINS,
  process.env.NODE_ENV,
  getLocalDevHostnames(),
);

const cspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https:${isDev ? " ws: wss:" : ""}`,
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(!isDev ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: false,
  serverExternalPackages: ["argon2"],
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/notes",
        destination: "/blog",
        permanent: true,
      },
      {
        source: "/notes/:path*",
        destination: "/blog",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: cspHeader,
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
