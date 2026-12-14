import { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { SiteNavbar } from "@/components/SiteNavbar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";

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

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Kashish Singh",
  alternateName: "kashishsinghrai",
  url: "https://kashishsinghrai.vercel.app",
  email: "mailto:kashishsingh.tech@gmail.com",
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
  sameAs: [
    "https://github.com/kashishsinghrai",
    "https://www.linkedin.com/in/kashishsinghrai",
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://kashishsinghrai.vercel.app"),
  title: {
    default: "Kashish Singh | Full-Stack Developer",
    template: "%s | Kashish Singh",
  },
  description:
    "B.Tech CSE student (2028) building web and mobile apps with Next.js, Node.js, Flutter and Python. Open to internships.",
  alternates: { canonical: "https://kashishsinghrai.vercel.app" },
  openGraph: {
    title: "Kashish Singh | Full-Stack Developer",
    description:
      "B.Tech CSE student (2028) building web and mobile apps with Next.js, Node.js, Flutter and Python. Open to internships.",
    url: "https://kashishsinghrai.vercel.app",
    siteName: "Kashish Singh",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kashish Singh | Full-Stack Developer",
    description:
      "B.Tech CSE student (2028) building web and mobile apps with Next.js, Node.js, Flutter and Python. Open to internships.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-foreground">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        <ThemeProvider>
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
