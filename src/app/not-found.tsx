import Link from "next/link";
import { ArrowLeft, FolderGit2, Mail } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="hero-backdrop flex min-h-[75vh] items-center justify-center px-4 py-16 sm:px-6">
      <div className="surface-card w-full max-w-lg space-y-6 p-7 text-center sm:p-10">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-elevated px-3.5 py-1 font-mono text-xs font-medium text-accent">
          <span>HTTP 404</span>
          <span aria-hidden="true">&middot;</span>
          <span>Route not found</span>
        </div>

        <div className="space-y-2.5">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Page not found
          </h1>
          <p className="text-sm leading-relaxed text-muted sm:text-base">
            This URL does not exist, may have been moved, or is currently
            unpublished.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-elevated/70 px-4 py-2.5 font-mono text-xs text-muted">
          status: 404 &middot; fallback routes available below
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              <span>Back home</span>
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/projects">
              <FolderGit2 className="h-4 w-4" />
              <span>View projects</span>
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/contact">
              <Mail className="h-4 w-4" />
              <span>Contact</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
