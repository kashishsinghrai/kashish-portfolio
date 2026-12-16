"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { GROUND_TRUTH_SETTING } from "@/lib/seed-data";

const settingSchema = z.object({
  aboutBio: z.string().trim().min(1).max(10000),
  avatarUrl: z.string().trim().max(500).optional(),
  resumeUrl: z.string().trim().max(500).optional(),
  githubUrl: z.string().trim().max(500).optional(),
  linkedinUrl: z.string().trim().max(500).optional(),
  contactEmail: z.string().trim().email().optional(),
  heroHeading: z.string().trim().max(160).optional(),
  heroSubheading: z.string().trim().max(500).optional(),
  heroChipText: z.string().trim().max(120).optional(),
  showOpenToWork: z.boolean().optional(),
});

export async function getSettingForAdmin() {
  await requireAuth();
  return prisma.setting.findUnique({ where: { id: "default" } });
}

export async function upsertSetting(data: z.input<typeof settingSchema>) {
  await requireAuth();
  const parsed = settingSchema.parse(data);

  const setting = await prisma.setting.upsert({
    where: { id: "default" },
    update: parsed,
    create: {
      id: "default",
      ...GROUND_TRUTH_SETTING,
      ...parsed,
    },
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.settings], ["/", "/about", "/resume", "/contact"]);
  return setting;
}
