import Link from "next/link";
import { ArrowRight, Download, FileText, Mail } from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/BrandIcons";
import { RotatingRole } from "@/components/Hero/RotatingRole";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

interface HeroProps {
  openToInternships?: boolean;
  chipText?: string;
  heading?: string;
  subheading?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  contactEmail?: string;
  resumeAvailable?: boolean;
  resumeFilename?: string;
}

export default function Hero({
  openToInternships = true,
  chipText = "Open to internships | Ahmedabad, India",
  heading = "Hi, I'm Kashish Singh.",
  subheading = "I build full-stack web and mobile products with a focus on backend systems: authentication, databases and APIs.",
  githubUrl = "https://github.com/kashishsinghrai",
  linkedinUrl = "https://www.linkedin.com/in/kashishsinghrai",
  contactEmail = "kashishsingh.tech@gmail.com",
  resumeAvailable = false,
  resumeFilename = "Kashish_Singh_Resume.pdf",
}: HeroProps) {
  return (
    <section className="hero-backdrop relative overflow-hidden border-b border-border">
      <div className="mx-auto max-w-[1120px] px-4 py-16 sm:px-6 md:py-24">
        <div className="max-w-3xl space-y-6">
          {openToInternships && (
            <Badge variant="accent" className="px-3.5 py-1.5 text-xs">
              <span
                className="h-2 w-2 rounded-full bg-accent"
                aria-hidden="true"
              />
              <span>{chipText}</span>
            </Badge>
          )}

          <h1 className="font-display font-bold tracking-tight text-foreground">
            {heading}
          </h1>

          <RotatingRole />

          <p className="prose-measure text-base leading-relaxed text-muted sm:text-lg">
            {subheading}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button asChild size="lg">
              <Link href="/projects">
                <span>View projects</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>

            {resumeAvailable ? (
              <Button asChild variant="secondary" size="lg">
                <a href="/api/resume?download=1" download={resumeFilename}>
                  <Download className="h-4 w-4" />
                  <span>Download resume</span>
                </a>
              </Button>
            ) : (
              <Button asChild variant="secondary" size="lg">
                <Link href="/resume">
                  <FileText className="h-4 w-4" />
                  <span>Resume</span>
                </Link>
              </Button>
            )}

            <div className="flex items-center gap-2 sm:ml-2">
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-muted transition-colors hover:bg-elevated hover:text-foreground"
              >
                <GitHubIcon className="h-5 w-5" />
              </a>
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-muted transition-colors hover:bg-elevated hover:text-foreground"
              >
                <LinkedInIcon className="h-5 w-5" />
              </a>
              <a
                href={`mailto:${contactEmail}`}
                aria-label="Send email"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-muted transition-colors hover:bg-elevated hover:text-foreground"
              >
                <Mail className="h-5 w-5" />
              </a>
            </div>
          </div>

          <p className="font-mono text-xs text-muted">
            B.Tech CSE &apos;28, Rai University
          </p>
        </div>
      </div>
    </section>
  );
}
