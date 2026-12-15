import Link from "next/link";
import { cacheLife } from "next/cache";
import { Mail, FileText } from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/BrandIcons";

interface FooterProps {
  footerText?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  contactEmail?: string;
}

export default async function Footer({
  footerText = "Kashish Singh — Backend-focused full-stack developer based in Ahmedabad, India.",
  githubUrl = "https://github.com/kashishsinghrai",
  linkedinUrl = "https://www.linkedin.com/in/kashishsinghrai",
  contactEmail = "kashishsingh.tech@gmail.com",
}: FooterProps) {
  "use cache";
  cacheLife("days");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-border bg-surface/50">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 font-display text-sm font-bold tracking-tight text-foreground transition-opacity hover:opacity-85"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent font-mono text-[11px] font-bold text-primary-foreground">
              KS
            </span>
            <span>Kashish Singh</span>
            <span className="hidden font-mono text-[11px] font-normal text-muted sm:inline">
              / kashishsinghrai
            </span>
          </Link>
          <p className="text-sm text-muted">{footerText}</p>
          <p className="text-xs text-muted">
            &copy; {year} Kashish Singh. MIT Licensed source.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-foreground"
          >
            <GitHubIcon className="h-4 w-4" />
            <span>GitHub</span>
          </a>
          <a
            href={linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-foreground"
          >
            <LinkedInIcon className="h-4 w-4" />
            <span>LinkedIn</span>
          </a>
          <a
            href={`mailto:${contactEmail}`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-foreground"
          >
            <Mail className="h-4 w-4" />
            <span>Email</span>
          </a>
          <Link
            href="/resume"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-xs font-medium text-muted transition-colors hover:bg-elevated hover:text-foreground"
          >
            <FileText className="h-4 w-4" />
            <span>Resume</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
