"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { AccentPicker } from "@/components/AccentPicker";
import { ScrollSpyNav } from "@/components/Navbar/ScrollSpyNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const LazyMobileDrawer = dynamic(
  () =>
    import("@/components/Navbar/MobileDrawer").then((mod) => mod.MobileDrawer),
  { ssr: false },
);

interface NavbarProps {
  showBlog?: boolean;
  showProjects?: boolean;
  showAbout?: boolean;
  showResume?: boolean;
  showContact?: boolean;
  hasAchievements?: boolean;
  contactEmail?: string;
}

export default function Navbar({
  showBlog = false,
  showProjects = true,
  showAbout = true,
  showResume = true,
  showContact = true,
  hasAchievements = false,
  contactEmail = "kashishsingh.tech@gmail.com",
}: NavbarProps) {
  const pathname = usePathname();
  const [drawerLoaded, setDrawerLoaded] = React.useState(false);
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
          <AccentPicker />
          <ThemeToggle />
          <Button asChild size="sm" className="hidden md:inline-flex">
            <a href={`mailto:${contactEmail}`}>Email me</a>
          </Button>

          <button
            type="button"
            onClick={() => {
              setDrawerLoaded(true);
              setOpen(true);
            }}
            aria-expanded={open}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground md:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          {drawerLoaded && (
            <LazyMobileDrawer
              open={open}
              onOpenChange={setOpen}
              pathname={pathname}
              navItems={navItems}
              hasAchievements={hasAchievements}
              contactEmail={contactEmail}
            />
          )}
        </div>
      </div>
      {pathname === "/" && <ScrollSpyNav hasAchievements={hasAchievements} />}
    </header>
  );
}
