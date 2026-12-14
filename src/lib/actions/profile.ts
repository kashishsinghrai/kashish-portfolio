"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";

const profileSchema = z.object({
  bio: z.string().trim().min(1).max(10000),
  avatarUrl: z.string().trim().max(500).optional(),
  resumeUrl: z.string().trim().max(500).optional(),
  githubUrl: z.string().trim().max(500).optional(),
  linkedinUrl: z.string().trim().max(500).optional(),
  twitterUrl: z.string().trim().max(500).optional(),
  currentFocus: z.string().trim().max(2000).optional(),
  education: z.string().trim().max(500).optional(),
  techStack: z.string().trim().max(4000).optional(),
  hardwareSetup: z.string().trim().max(2000).optional(),
  lastUpdated: z.string().trim().max(100).optional(),
});

export async function getProfile() {
  return prisma.profile.findFirst();
}

export async function upsertProfile(data: z.input<typeof profileSchema>) {
  await requireAuth();
  const parsed = profileSchema.parse(data);

  const existing = await prisma.profile.findFirst();
  const profile = existing
    ? await prisma.profile.update({
        where: { id: existing.id },
        data: parsed,
      })
    : await prisma.profile.create({
        data: parsed,
      });

  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/admin");
  return profile;
}
