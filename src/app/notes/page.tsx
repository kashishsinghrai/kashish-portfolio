export const dynamic = "force-dynamic";

import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";
import { EmptyState } from "@/components/ui/EmptyState";
import Footer from "@/components/Footer/Footer";

export const metadata: Metadata = {
  title: "Notes",
  description: "Short engineering notes by Kashish Singh.",
};

export default async function NotesPage() {
  let notes: {
    id: string;
    title: string;
    category: string | null;
    createdAt: Date;
  }[] = [];

  if (hasDatabaseUrl()) {
    try {
      notes = await prisma.note.findMany({
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, category: true, createdAt: true },
      });
    } catch {
      notes = [];
    }
  }

  return (
    <>
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 md:py-20">
        <header className="mb-10 space-y-2">
          <p className="font-mono text-xs uppercase tracking-wider text-accent">
            Notes
          </p>
          <h1>Engineering Notes</h1>
        </header>

        {notes.length === 0 ? (
          <EmptyState
            title="No notes published yet"
            description="Notes created in the admin panel will appear here."
          />
        ) : (
          <ul className="surface-card divide-y divide-border overflow-hidden">
            {notes.map((note) => (
              <li key={note.id}>
                <Link
                  href={`/notes/${note.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-elevated/60"
                >
                  <span className="font-medium text-foreground">
                    {note.title}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {note.createdAt.toLocaleDateString("en-US", {
                      month: "short",
                      day: "2-digit",
                      year: "numeric",
                    })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Footer />
    </>
  );
}
