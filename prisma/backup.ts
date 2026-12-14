import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupDir = path.join(process.cwd(), "backups");
    mkdirSync(backupDir, { recursive: true });

    const data: Record<string, unknown> = {
      exportedAt: new Date().toISOString(),
    };

    const queries: Array<[string, () => Promise<unknown>]> = [
      ["projects", () => prisma.project.findMany()],
      ["projectImages", () => prisma.projectImage.findMany()],
      ["skillCategories", () => prisma.skillCategory.findMany()],
      ["skills", () => prisma.skill.findMany()],
      ["experiences", () => prisma.experience.findMany()],
      ["achievements", () => prisma.achievement.findMany()],
      ["posts", () => prisma.post.findMany({ include: { tags: true } })],
      ["tags", () => prisma.tag.findMany()],
      ["messages", () => prisma.message.findMany()],
      ["media", () => prisma.media.findMany()],
      ["settings", () => prisma.setting.findMany()],
      ["auditLogs", () => prisma.auditLog.findMany()],
    ];

    for (const [key, queryFn] of queries) {
      try {
        data[key] = await queryFn();
      } catch {
        data[key] = { skipped: "Table not initialized yet" };
      }
    }

    const outPath = path.join(backupDir, `backup-${timestamp}.json`);
    writeFileSync(outPath, JSON.stringify(data, null, 2), "utf-8");
    console.log(`Database backup written to ${outPath}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Backup failed:", err);
  process.exit(1);
});
