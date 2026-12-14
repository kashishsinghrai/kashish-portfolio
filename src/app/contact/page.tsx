import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/BrandIcons";
import { Button } from "@/components/ui/Button";
import Footer from "@/components/Footer/Footer";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Kashish Singh for backend and full-stack internships or project inquiries.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 md:py-20">
        <header className="mb-10 space-y-3">
          <p className="font-mono text-xs uppercase tracking-wider text-accent">
            Contact
          </p>
          <h1>Get in Touch</h1>
          <p className="prose-measure text-base text-muted sm:text-lg">
            Open to backend and full-stack software engineering internships.
            Reach out directly by email or connect on GitHub and LinkedIn.
          </p>
        </header>

        <div className="surface-card max-w-2xl space-y-6 p-6 sm:p-8">
          <div className="space-y-2">
            <h2 className="text-xl font-bold">Direct Email</h2>
            <p className="text-sm text-muted">
              The fastest way to reach me is at{" "}
              <a
                href="mailto:kashishsingh.tech@gmail.com"
                className="font-medium text-primary hover:underline"
              >
                kashishsingh.tech@gmail.com
              </a>
              .
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <a href="mailto:kashishsingh.tech@gmail.com">
                <Mail className="h-4 w-4" />
                <span>Send Email</span>
              </a>
            </Button>
            <Button asChild variant="secondary">
              <a
                href="https://www.linkedin.com/in/kashishsinghrai"
                target="_blank"
                rel="noopener noreferrer"
              >
                <LinkedInIcon className="h-4 w-4" />
                <span>LinkedIn</span>
              </a>
            </Button>
            <Button asChild variant="secondary">
              <a
                href="https://github.com/kashishsinghrai"
                target="_blank"
                rel="noopener noreferrer"
              >
                <GitHubIcon className="h-4 w-4" />
                <span>GitHub</span>
              </a>
            </Button>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
