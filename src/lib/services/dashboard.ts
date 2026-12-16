import "server-only";
import { prisma } from "@/lib/db";

export async function getAdminDashboardStats() {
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
    prisma.message.count({
      where: { deletedAt: null, read: false, archived: false },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        summary: true,
        metadata: true,
        createdAt: true,
      },
    }),
  ]);

  return {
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
}

export async function listAuditEntriesForAdmin(limit = 50) {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 50, 1), 100);
  return prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: safeLimit,
    select: {
      id: true,
      actorId: true,
      action: true,
      entityType: true,
      entityId: true,
      summary: true,
      metadata: true,
      createdAt: true,
    },
  });
}
