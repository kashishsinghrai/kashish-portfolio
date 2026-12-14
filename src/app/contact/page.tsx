import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/BrandIcons";
import { ContactForm } from "@/components/ContactForm";
import Footer from "@/components/Footer/Footer";
import { getPublicSetting } from "@/lib/content";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Kashish Singh for backend and full-stack internships or project inquiries.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const setting = await getPublicSetting();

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
            Send a message using the form or reach out directly via email.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
          <ContactForm contactEmail={setting.contactEmail} />

          <aside className="surface-card h-fit space-y-5 p-6 sm:p-8">
            <h2 className="text-lg font-bold">Direct Links</h2>
            <ul className="space-y-3 text-sm text-muted">
              <li>
                <a
                  href={`mailto:${setting.contactEmail}`}
                  className="inline-flex items-center gap-2.5 text-foreground hover:text-primary"
                >
                  <Mail className="h-4 w-4 text-primary" />
                  <span>{setting.contactEmail}</span>
                </a>
              </li>
              <li>
                <a
                  href={setting.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 text-foreground hover:text-primary"
                >
                  <GitHubIcon className="h-4 w-4 text-primary" />
                  <span>GitHub (@kashishsinghrai)</span>
                </a>
              </li>
              <li>
                <a
                  href={setting.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 text-foreground hover:text-primary"
                >
                  <LinkedInIcon className="h-4 w-4 text-primary" />
                  <span>LinkedIn</span>
                </a>
              </li>
            </ul>
            <p className="border-t border-border pt-4 font-mono text-xs text-muted">
              Ahmedabad, Gujarat, India
            </p>
          </aside>
        </div>
      </div>
      <Footer
        footerText={setting.footerText}
        githubUrl={setting.githubUrl}
        linkedinUrl={setting.linkedinUrl}
        contactEmail={setting.contactEmail}
      />
    </>
  );
}
