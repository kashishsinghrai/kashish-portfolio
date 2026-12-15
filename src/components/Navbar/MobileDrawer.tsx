"use client";

import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { getHomeSections } from "@/components/Navbar/ScrollSpyNav";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export function MobileDrawer({
  open,
  onOpenChange,
  pathname,
  navItems,
  hasAchievements,
  contactEmail,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string | null;
  navItems: Array<{ name: string; href: string }>;
  hasAchievements: boolean;
  contactEmail: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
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
              onClick={() => onOpenChange(false)}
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
                pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => onOpenChange(false)}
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

          {pathname === "/" && (
            <div className="mt-6 border-t border-border pt-4">
              <p className="mb-2 px-4 font-mono text-[11px] uppercase tracking-wider text-muted">
                On this page
              </p>
              <div className="grid grid-cols-2 gap-1.5 px-2">
                {getHomeSections(hasAchievements).map((sec) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    onClick={() => onOpenChange(false)}
                    className="rounded-lg px-3 py-2 text-xs font-medium text-muted hover:bg-elevated hover:text-foreground"
                  >
                    {sec.label}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="mt-auto border-t border-border pt-4">
            <Button asChild className="w-full">
              <a
                href={`mailto:${contactEmail}`}
                onClick={() => onOpenChange(false)}
              >
                {contactEmail}
              </a>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
