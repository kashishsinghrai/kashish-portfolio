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
  const baseUrl = setting.siteUrl || "https://kashishsinghrai.vercel.app";

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: setting.siteTitle,
      template: "%s | Kashish Singh",
    },
    description: setting.siteDescription,
    alternates: { canonical: baseUrl },
    openGraph: {
      title: setting.siteTitle,
      description: setting.siteDescription,
      url: baseUrl,
      siteName: "Kashish Singh",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: setting.siteTitle,
      description: setting.siteDescription,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const setting = await getPublicSetting();
  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Kashish Singh",
    alternateName: "kashishsinghrai",
    url: setting.siteUrl,
    email: `mailto:${setting.contactEmail}`,
    jobTitle: "Full-Stack Developer",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Ahmedabad",
      addressRegion: "Gujarat",
      addressCountry: "IN",
    },
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: "Rai University",
    },
    sameAs: [setting.githubUrl, setting.linkedinUrl].filter(Boolean),
  };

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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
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
