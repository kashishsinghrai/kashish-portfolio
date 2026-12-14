import { writeFileSync } from "node:fs";
import path from "node:path";
import * as argon2 from "argon2";
import { PrismaClient } from "@prisma/client";
import {
  buildDefaultSnapshot,
  GROUND_TRUTH_ACHIEVEMENTS,
  GROUND_TRUTH_EXPERIENCES,
  GROUND_TRUTH_PROJECTS,
  GROUND_TRUTH_SETTING,
  GROUND_TRUTH_SKILL_CATEGORIES,
} from "../src/lib/seed-data";

async function main() {
  const prisma = new PrismaClient();
  try {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      throw new Error(
        "ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required to run seed.",
      );
    }

    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    await prisma.adminUser.upsert({
      where: { email: adminEmail },
      update: { passwordHash, name: "Kashish Singh", role: "OWNER" },
      create: {
        email: adminEmail,
        passwordHash,
        name: "Kashish Singh",
        role: "OWNER",
      },
    });

    await prisma.setting.upsert({
      where: { id: "default" },
      update: GROUND_TRUTH_SETTING,
      create: {
        id: "default",
        ...GROUND_TRUTH_SETTING,
      },
    });

    for (const p of GROUND_TRUTH_PROJECTS) {
      await prisma.project.upsert({
        where: { slug: p.slug },
        update: {
          title: p.title,
          summary: p.summary,
          longDescription: p.longDescription,
          role: p.role,
          problem: p.problem,
          approach: p.approach,
          architectureDiagram: p.architectureDiagram,
          challenges: p.challenges,
          results: p.results,
          techTags: p.techTags,
          liveUrl: p.liveUrl,
          githubUrl: p.githubUrl,
          docsUrl: p.docsUrl,
          coverImage: p.coverImage,
          featured: p.featured,
          startDate: p.startDate,
          endDate: p.endDate,
          status: p.status,
          sortOrder: p.sortOrder,
          deletedAt: null,
        },
        create: {
          title: p.title,
          slug: p.slug,
          summary: p.summary,
          longDescription: p.longDescription,
          role: p.role,
          problem: p.problem,
          approach: p.approach,
          architectureDiagram: p.architectureDiagram,
          challenges: p.challenges,
          results: p.results,
          techTags: p.techTags,
          liveUrl: p.liveUrl,
          githubUrl: p.githubUrl,
          docsUrl: p.docsUrl,
          coverImage: p.coverImage,
          featured: p.featured,
          startDate: p.startDate,
          endDate: p.endDate,
          status: p.status,
          sortOrder: p.sortOrder,
        },
      });
    }

    for (const cat of GROUND_TRUTH_SKILL_CATEGORIES) {
      const savedCategory = await prisma.skillCategory.upsert({
        where: { slug: cat.slug },
        update: {
          name: cat.name,
          sortOrder: cat.sortOrder,
          status: "PUBLISHED",
          deletedAt: null,
        },
        create: {
          name: cat.name,
          slug: cat.slug,
          sortOrder: cat.sortOrder,
          status: "PUBLISHED",
        },
      });

      for (const sk of cat.skills) {
        await prisma.skill.upsert({
          where: {
            categoryId_name: {
              categoryId: savedCategory.id,
              name: sk.name,
            },
          },
          update: {
            level: sk.level,
            icon: sk.icon,
            sortOrder: sk.sortOrder,
            status: "PUBLISHED",
            deletedAt: null,
          },
          create: {
            categoryId: savedCategory.id,
            name: sk.name,
            level: sk.level,
            icon: sk.icon,
            sortOrder: sk.sortOrder,
            status: "PUBLISHED",
          },
        });
      }
    }

    for (const exp of GROUND_TRUTH_EXPERIENCES) {
      await prisma.experience.upsert({
        where: { id: exp.id },
        update: {
          title: exp.title,
          organization: exp.organization,
          type: exp.type,
          startDate: exp.startDate,
          endDate: exp.endDate,
          description: exp.description,
          certificateRef: exp.certificateRef,
          certificateUrl: exp.certificateUrl,
          status: exp.status,
          sortOrder: exp.sortOrder,
          deletedAt: null,
        },
        create: exp,
      });
    }

    for (const ach of GROUND_TRUTH_ACHIEVEMENTS) {
      await prisma.achievement.upsert({
        where: { id: ach.id },
        update: {
          title: ach.title,
          issuer: ach.issuer,
          year: ach.year,
          description: ach.description,
          url: ach.url,
          status: ach.status,
          sortOrder: ach.sortOrder,
          deletedAt: null,
        },
        create: ach,
      });
    }

    const snapshotPath = path.join(process.cwd(), "content", "snapshot.json");
    writeFileSync(
      snapshotPath,
      JSON.stringify(buildDefaultSnapshot(), null, 2) + "\n",
      "utf-8",
    );
    console.log("Seed completed and content/snapshot.json synced.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
