import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { GROUND_TRUTH_SETTING } from "@/lib/seed-data";
import { isValidUploadedResumeUrl } from "@/lib/public-filters";
import { safeUrlSchema } from "@/lib/validation";
import {
  ServiceError,
  writeServiceAudit,
  type ServiceExecutionContext,
} from "@/lib/services/context";

export const SETTING_REVALIDATE_PATHS = [
  "/",
  "/projects",
  "/about",
  "/blog",
  "/contact",
  "/resume",
  "/sitemap.xml",
  "/api/resume",
];

export const settingsInputSchema = z.object({
  siteTitle: z.string().trim().min(2).max(120),
  siteDescription: z.string().trim().min(10).max(300),
  heroChipText: z.string().trim().min(2).max(120),
  showOpenToWork: z.boolean(),
  heroHeading: z.string().trim().min(2).max(120),
  heroSubheading: z.string().trim().min(10).max(500),
  aboutBio: z.string().trim().min(10).max(10000),
  aboutFocus: z.array(z.string().trim().min(1).max(120)).max(12),
  avatarUrl: safeUrlSchema.optional().or(z.literal("")),
  resumeUrl: safeUrlSchema.optional().or(z.literal("")),
  resumeFilename: z
    .string()
    .trim()
    .min(5)
    .max(120)
    .regex(/^[A-Za-z0-9_.-]+\.pdf$/i, "Resume filename must end in .pdf"),
  contactEmail: z.string().trim().email().max(160),
  githubUrl: safeUrlSchema,
  linkedinUrl: safeUrlSchema,
  siteUrl: safeUrlSchema,
  navojitTitle: z.string().trim().min(2).max(120),
  navojitText: z.string().trim().min(10).max(2000),
  footerText: z.string().trim().min(4).max(300),
  defaultTheme: z.enum(["dark", "light", "system"]),
  showProjectsNav: z.boolean(),
  showAboutNav: z.boolean(),
  showResumeNav: z.boolean(),
  showContactNav: z.boolean(),
  showBlogNav: z.boolean(),
});

export type SettingsInput = z.input<typeof settingsInputSchema>;

export async function getSettingRecord() {
  const row = await prisma.setting.findUnique({ where: { id: "default" } });
  if (!row) {
    return GROUND_TRUTH_SETTING;
  }
  return {
    siteTitle: row.siteTitle,
    siteDescription: row.siteDescription,
    heroChipText: row.heroChipText,
    showOpenToWork: row.showOpenToWork,
    heroHeading: row.heroHeading,
    heroSubheading: row.heroSubheading,
    aboutBio: row.aboutBio,
    aboutFocus: row.aboutFocus,
    avatarUrl: row.avatarUrl ?? "/me.jpg",
    resumeUrl: row.resumeUrl ?? "",
    resumeFilename: row.resumeFilename,
    contactEmail: row.contactEmail,
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    siteUrl: row.siteUrl,
    navojitTitle: row.navojitTitle,
    navojitText: row.navojitText,
    footerText: row.footerText,
    defaultTheme: row.defaultTheme as "dark" | "light" | "system",
    showProjectsNav: row.showProjectsNav,
    showAboutNav: row.showAboutNav,
    showResumeNav: row.showResumeNav,
    showContactNav: row.showContactNav,
    showBlogNav: row.showBlogNav,
  };
}

export async function updateSettingRecord(
  input: Partial<SettingsInput>,
  ctx: ServiceExecutionContext,
) {
  const partialParsed = settingsInputSchema.partial().parse(input);
  const current = await getSettingRecord();
  const parsed = settingsInputSchema.parse({
    ...current,
    ...partialParsed,
  });

  const saved = await prisma.setting.upsert({
    where: { id: "default" },
    update: {
      ...parsed,
      avatarUrl: parsed.avatarUrl || "/me.jpg",
      resumeUrl: parsed.resumeUrl || "",
    },
    create: {
      id: "default",
      ...parsed,
      avatarUrl: parsed.avatarUrl || "/me.jpg",
      resumeUrl: parsed.resumeUrl || "",
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "UPDATE_SETTINGS",
    entityType: "Setting",
    entityId: saved.id,
    summary: "Updated site settings, navigation, and resume metadata",
  });

  ctx.invalidate([PORTFOLIO_TAGS.settings], SETTING_REVALIDATE_PATHS);

  return saved;
}

export async function setActiveResumeRecord(
  resumeUrl: string,
  ctx: ServiceExecutionContext,
) {
  const cleanedUrl = safeUrlSchema.parse(resumeUrl);
  if (cleanedUrl !== "" && !isValidUploadedResumeUrl(cleanedUrl)) {
    throw new ServiceError(
      "Resume URL must reference an uploaded PDF (/uploads/... or https://...).",
      400,
    );
  }

  const saved = await prisma.setting.upsert({
    where: { id: "default" },
    update: { resumeUrl: cleanedUrl },
    create: {
      ...GROUND_TRUTH_SETTING,
      id: "default",
      resumeUrl: cleanedUrl,
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "UPDATE_SETTINGS",
    entityType: "Setting",
    entityId: saved.id,
    summary: cleanedUrl
      ? "Linked active resume PDF for public site"
      : "Cleared active resume PDF link",
  });

  ctx.invalidate([PORTFOLIO_TAGS.settings], SETTING_REVALIDATE_PATHS);

  return saved;
}
