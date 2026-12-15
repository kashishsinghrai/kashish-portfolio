import Link from "next/link";
import { redirect } from "next/navigation";
import {
  FolderKanban,
  Wrench,
  Briefcase,
  Award,
  FileText,
  Mail,
  Plus,
  ShieldAlert,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { getVerifiedSession } from "@/lib/session";

export const instant = false;

interface DashboardStats {
  dbAvailable: boolean;
  projectsPublished: number;
  projectsDraft: number;
  skillsCount: number;
  experiencesCount: number;
  achievementsPublished: number;
  achievementsDraft: number;
  postsPublished: number;
  postsDraft: number;
  unreadMessages: number;
  recentLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    summary: string;
    createdAt: Date;
  }>;
}

async function loadDashboardStats(): Promise<DashboardStats> {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/admin/login");
  }
  try {
    const [
      projectsPublished,
      projectsDraft,
      skillsCount,
      experiencesCount,
      achievementsPublished,
      achievementsDraft,
      postsPublished,
      postsDraft,
      unreadMessages,
      recentLogs,
    ] = await Promise.all([
      prisma.project.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
      prisma.project.count({ where: { deletedAt: null, status: "DRAFT" } }),
      prisma.skill.count({ where: { deletedAt: null } }),
      prisma.experience.count({ where: { deletedAt: null } }),
      prisma.achievement.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
      prisma.achievement.count({ where: { deletedAt: null, status: "DRAFT" } }),
      prisma.post.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
      prisma.post.count({ where: { deletedAt: null, status: "DRAFT" } }),
      prisma.message.count({ where: { deletedAt: null, read: false, archived: false } }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          action: true,
          entityType: true,
          summary: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      dbAvailable: true,
      projectsPublished,
      projectsDraft,
      skillsCount,
      experiencesCount,
      achievementsPublished,
      achievementsDraft,
      postsPublished,
      postsDraft,
      unreadMessages,
      recentLogs,
    };
  } catch {
    return {
      dbAvailable: false,
      projectsPublished: 0,
      projectsDraft: 0,
      skillsCount: 0,
      experiencesCount: 0,
      achievementsPublished: 0,
      achievementsDraft: 0,
      postsPublished: 0,
      postsDraft: 0,
      unreadMessages: 0,
      recentLogs: [],
    };
  }
}

export default async function AdminDashboardPage() {
  const stats = await loadDashboardStats();

  const cards = [
    {
      label: "Projects",
      value: `${stats.projectsPublished} live`,
      sub: `${stats.projectsDraft} draft`,
      href: "/admin/projects",
      icon: FolderKanban,
    },
    {
      label: "Skills",
      value: String(stats.skillsCount),
      sub: "across categories",
      href: "/admin/skills",
      icon: Wrench,
    },
    {
      label: "Experience & Training",
      value: String(stats.experiencesCount),
      sub: "timeline items",
      href: "/admin/experience",
      icon: Briefcase,
    },
    {
      label: "Achievements",
      value: `${stats.achievementsPublished} live`,
      sub: `${stats.achievementsDraft} awaiting review`,
      href: "/admin/achievements",
      icon: Award,
    },
    {
      label: "Blog Posts",
      value: `${stats.postsPublished} live`,
      sub: `${stats.postsDraft} draft`,
      href: "/admin/posts",
      icon: FileText,
    },
    {
      label: "Unread Messages",
      value: String(stats.unreadMessages),
      sub: "in contact inbox",
      href: "/admin/messages",
      icon: Mail,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage portfolio content, inbox messages, and security settings. Changes revalidate the public site immediately.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/projects"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Manage Projects
          </Link>
          <Link
            href="/admin/settings"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground hover:bg-elevated"
          >
            Site Settings
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {!stats.dbAvailable && (
        <div className="flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-foreground">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
          <div>
            <p className="font-semibold text-danger">Database connection unavailable</p>
            <p className="mt-0.5 text-muted">
              PostgreSQL is currently unreachable in this environment. Public pages continue serving from the static content snapshot, while CMS edits require a live database connection.
            </p>
          </div>
        </div>
      )}

      <section aria-label="Content overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="surface-card surface-card-hover group flex items-start justify-between p-5"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {card.label}
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-foreground">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-muted">{card.sub}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-elevated text-muted group-hover:text-primary transition-colors">
                <Icon className="h-5 w-5" />
              </div>
            </Link>
          );
        })}
      </section>

      <section aria-label="Quick links" className="surface-card p-6">
        <h2 className="font-display text-lg font-bold text-foreground">
          Quick actions
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/admin/projects"
            className="flex items-center justify-between rounded-xl border border-border bg-elevated/40 px-4 py-3 text-sm font-medium text-foreground hover:bg-elevated"
          >
            Add or reorder projects
            <ArrowUpRight className="h-4 w-4 text-muted" />
          </Link>
          <Link
            href="/admin/achievements"
            className="flex items-center justify-between rounded-xl border border-border bg-elevated/40 px-4 py-3 text-sm font-medium text-foreground hover:bg-elevated"
          >
            Review draft achievements
            <ArrowUpRight className="h-4 w-4 text-muted" />
          </Link>
          <Link
            href="/admin/messages"
            className="flex items-center justify-between rounded-xl border border-border bg-elevated/40 px-4 py-3 text-sm font-medium text-foreground hover:bg-elevated"
          >
            Check inbox messages
            <ArrowUpRight className="h-4 w-4 text-muted" />
          </Link>
          <Link
            href="/admin/security"
            className="flex items-center justify-between rounded-xl border border-border bg-elevated/40 px-4 py-3 text-sm font-medium text-foreground hover:bg-elevated"
          >
            Password, 2FA & backups
            <ArrowUpRight className="h-4 w-4 text-muted" />
          </Link>
        </div>
      </section>

      <section aria-label="Recent audit activity" className="surface-card p-6">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted" />
          <h2 className="font-display text-lg font-bold text-foreground">
            Recent activity
          </h2>
        </div>

        {stats.recentLogs.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No audit events recorded yet. Sign-ins, edits, and deletions will appear here.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {stats.recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="mr-2 inline-block rounded-md bg-elevated px-2 py-0.5 font-mono text-xs text-primary">
                    {log.action}
                  </span>
                  <span className="text-foreground">{log.summary}</span>
                </div>
                <time
                  dateTime={log.createdAt.toISOString()}
                  className="shrink-0 font-mono text-xs text-muted"
                >
                  {log.createdAt.toISOString().replace("T", " ").slice(0, 19)} UTC
                </time>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
