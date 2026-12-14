import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import Footer from "@/components/Footer/Footer";

export const metadata: Metadata = {
  title: "Resume",
  description: "View or download the resume of Kashish Singh.",
  alternates: { canonical: "/resume" },
};

export default function ResumePage() {
  return (
    <>
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">
              Resume
            </p>
            <h1>Curriculum Vitae</h1>
            <p className="text-sm text-muted">
              B.Tech CSE &apos;28, Rai University &middot; Backend &amp; Full-Stack
              Developer
            </p>
          </div>

          <Button asChild size="md">
            <a href="/Kashish_Singh_Resume.pdf" download="Kashish_Singh_Resume.pdf">
              <Download className="h-4 w-4" />
              <span>Download PDF</span>
            </a>
          </Button>
        </div>

        <div className="surface-card overflow-hidden p-2">
          <iframe
            src="/Kashish_Singh_Resume.pdf"
            title="Kashish Singh Resume"
            className="h-[75vh] w-full rounded-xl bg-white"
          />
        </div>
      </div>
      <Footer />
    </>
  );
}
