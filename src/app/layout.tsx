import { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { SiteNavbar } from "@/components/SiteNavbar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { buildAccentInitScript } from "@/lib/accent-presets";
import { getPublicSetting } from "@/lib/content";
import { getSiteUrl } from "@/lib/env";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const setting = await getPublicSetting();
  const baseUrl = getSiteUrl();
  const defaultTitle =
    setting.siteTitle &&
    setting.siteTitle !== "Kashish Singh | Full-Stack Developer"
      ? setting.siteTitle
      : "Kashish Singh — Portfolio | Software Engineer & Backend Developer";
  const defaultDescription =
    setting.siteDescription &&
    setting.siteDescription !==
      "B.Tech CSE student (2028) building web and mobile apps with Next.js, Node.js, Flutter and Python. Open to internships."
      ? setting.siteDescription
      : "Kashish Singh Portfolio — Software Engineer and Backend Developer (B.Tech CSE '28) building web applications, REST APIs, and mobile products with TypeScript, Next.js, Node.js, PostgreSQL, Python, and Flutter.";

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: defaultTitle,
      template: "%s | Kashish Singh",
    },
    description: defaultDescription,
    keywords: [
      "Kashish Singh",
      "Kashish Singh Portfolio",
      "Kashish Singh Software Engineer",
      "Kashish Singh Backend Developer",
      "Kashish Singh Full-Stack Developer",
      "Backend Developer",
      "Software Engineer",
      "Full-Stack Developer",
      "Next.js",
      "TypeScript",
      "Node.js",
      "PostgreSQL",
      "Python",
      "Flutter",
    ],
    authors: [{ name: "Kashish Singh", url: baseUrl }],
    creator: "Kashish Singh",
    publisher: "Kashish Singh",
    alternates: { canonical: baseUrl },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-snippet": -1,
        "max-image-preview": "large",
        "max-video-preview": -1,
      },
    },
    openGraph: {
      title: defaultTitle,
      description: defaultDescription,
      url: baseUrl,
      siteName: "Kashish Singh Portfolio",
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description: defaultDescription,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const setting = await getPublicSetting();

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: buildAccentInitScript() }}
        />
      </head>
      <body className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-foreground">
        <ThemeProvider defaultTheme={setting.defaultTheme}>
          <ToastProvider>
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <Suspense
              fallback={
                <header className="elevated-nav sticky top-0 z-40 h-16 w-full" />
              }
            >
              <SiteNavbar />
            </Suspense>
            <main id="main-content" className="flex-1 w-full">
              {children}
            </main>
          </ToastProvider>
        </ThemeProvider>
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
