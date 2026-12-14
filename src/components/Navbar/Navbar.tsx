"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface NavbarProps {
  showBlog?: boolean;
  showProjects?: boolean;
  showAbout?: boolean;
  showResume?: boolean;
  showContact?: boolean;
  contactEmail?: string;
}

export default function Navbar({
  showBlog = false,
  showProjects = true,
  showAbout = true,
  showResume = true,
  showContact = true,
  contactEmail = "kashishsingh.tech@gmail.com",
}: NavbarProps) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const navItems = [
    ...(showProjects ? [{ name: "Projects", href: "/projects" }] : []),
    ...(showAbout ? [{ name: "About", href: "/about" }] : []),
    ...(showBlog ? [{ name: "Blog", href: "/blog" }] : []),
    ...(showResume ? [{ name: "Resume", href: "/resume" }] : []),
    ...(showContact ? [{ name: "Contact", href: "/contact" }] : []),
  ];

  return (
    <header className="elevated-nav sticky top-0 z-40 w-full">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-foreground transition-opacity hover:opacity-85"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent font-mono text-xs font-bold text-primary-foreground">
            KS
          </span>
          <span>Kashish Singh</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active =
              pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-elevated text-foreground"
                    : "text-muted hover:bg-elevated/60 hover:text-foreground",
                )}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild size="sm" className="hidden md:inline-flex">
            <a href={`mailto:${contactEmail}`}>Email me</a>
          </Button>

          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground md:hidden cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
              <Dialog.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 right-0 z-50 flex w-72 max-w-[85vw] flex-col border-l border-border bg-surface p-6 shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <Dialog.Title className="font-display text-base font-bold text-foreground">
                    Navigation
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-elevated hover:text-foreground cursor-pointer"
                      aria-label="Close navigation menu"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </Dialog.Close>
                </div>

                <nav aria-label="Mobile" className="mt-6 flex flex-col gap-2">
                  <Link
                    href="/"
                    onClick={() => setOpen(false)}
                    className={cn(
                      "rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                      pathname === "/"
                        ? "bg-elevated text-foreground"
                        : "text-muted hover:bg-elevated hover:text-foreground",
                    )}
                  >
                    Home
                  </Link>
                  {navItems.map((item) => {
                    const active =
                      pathname === item.href ||
                      pathname?.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                          active
                            ? "bg-elevated text-foreground"
                            : "text-muted hover:bg-elevated hover:text-foreground",
                        )}
                      >
                        {item.name}
                      </Link>
                    );
                  })}
                </nav>

                <div className="mt-auto border-t border-border pt-4">
                  <Button asChild className="w-full">
                    <a
                      href={`mailto:${contactEmail}`}
                      onClick={() => setOpen(false)}
                    >
                      {contactEmail}
                    </a>
                  </Button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
