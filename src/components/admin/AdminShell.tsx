"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  LayoutDashboard,
  FolderKanban,
  Wrench,
  Briefcase,
  Award,
  FileText,
  Mail,
  Image as ImageIcon,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import { logoutAction } from "@/lib/actions/auth";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/skills", label: "Skills", icon: Wrench },
  { href: "/admin/experience", label: "Experience", icon: Briefcase },
  { href: "/admin/achievements", label: "Achievements", icon: Award },
  { href: "/admin/posts", label: "Posts", icon: FileText },
  { href: "/admin/messages", label: "Messages", icon: Mail },
  { href: "/admin/media", label: "Media", icon: ImageIcon },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/admin/security", label: "Security & Data", icon: ShieldCheck },
];

export function AdminShell({
  email,
  children,
}: {
  email: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleLogout = async () => {
    await logoutAction();
    router.push("/admin/login");
    router.refresh();
  };

  const navContent = (onSelect?: () => void) => (
    <div className="flex h-full flex-col gap-6">
      <div>
        <Link
          href="/admin"
          onClick={onSelect}
          className="flex items-center gap-2.5 font-display text-base font-bold text-foreground"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-mono text-xs font-bold text-primary-foreground">
            CMS
          </span>
          <span>Portfolio Admin</span>
        </Link>
        <p className="mt-1.5 truncate font-mono text-xs text-muted">{email}</p>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-1">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname?.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onSelect}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted hover:bg-elevated hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-border pt-4">
        <Link
          href="/"
          target="_blank"
          className="flex min-h-10 items-center justify-between rounded-xl border border-border px-3.5 py-2 text-xs font-medium text-muted hover:bg-elevated hover:text-foreground"
        >
          <span>View public site</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-danger/30 px-3.5 py-2 text-sm font-medium text-danger hover:bg-danger/10 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Mobile top bar */}
      <header className="elevated-nav sticky top-0 z-40 flex h-16 items-center justify-between px-4 md:hidden">
        <Link
          href="/admin"
          className="font-display text-sm font-bold text-foreground"
        >
          Portfolio Admin
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                aria-label="Open admin menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs" />
              <Dialog.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-r border-border bg-surface p-5 shadow-2xl"
              >
                <div className="mb-4 flex items-center justify-between">
                  <Dialog.Title className="text-sm font-bold text-foreground">
                    Menu
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close admin menu"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-elevated cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </Dialog.Close>
                </div>
                {navContent(() => setMobileOpen(false))}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1280px] gap-8 px-4 py-6 sm:px-6 md:py-10">
        <aside className="hidden w-64 shrink-0 md:block">
          <div className="surface-card sticky top-8 space-y-4 p-5">
            <div className="flex justify-end">
              <ThemeToggle />
            </div>
            {navContent()}
          </div>
        </aside>

        <div className="min-w-0 flex-1 pb-20">{children}</div>
      </div>
    </div>
  );
}
