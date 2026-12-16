import "server-only";
import { z } from "zod";
import { parseAllowedDevOrigins } from "@/lib/dev-origins";

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const booleanFlagSchema = z
  .string()
  .optional()
  .default("false")
  .transform((val) => {
    const normalized = val.trim().toLowerCase();
    return normalized === "true" || normalized === "1";
  });

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().optional().default(""),
  DIRECT_URL: z.string().optional().default(""),
  AUTH_SECRET: z.string().optional().default(""),
  NEXT_PUBLIC_SITE_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().optional().default("https://kashishsinghrai.vercel.app"),
  ),
  RESEND_API_KEY: z.string().optional().default(""),
  MAIL_FROM: z.preprocess(
    emptyToUndefined,
    z.string().trim().optional().default("onboarding@resend.dev"),
  ),
  ADMIN_RESET_EMAIL: z.preprocess(
    emptyToUndefined,
    z.string().trim().email().optional(),
  ),
  RESEND_FROM_EMAIL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .optional()
      .default("Portfolio Contact <onboarding@resend.dev>"),
  ),
  CONTACT_TO_EMAIL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .email()
      .optional()
      .default("kashishsingh.tech@gmail.com"),
  ),
  STORAGE_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(["local", "supabase", "cloudinary"]).optional().default("local"),
  ),
  SUPABASE_URL: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  SUPABASE_STORAGE_BUCKET: z.preprocess(
    emptyToUndefined,
    z.string().optional().default("portfolio-media"),
  ),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  DEV_ALLOWED_ORIGINS: z.string().optional().default(""),
  MOBILE_API_ENABLED: booleanFlagSchema,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Validates and returns parsed runtime server environment variables.
 * Seed/CLI-only variables (ADMIN_EMAIL, ADMIN_PASSWORD) are intentionally excluded
 * so runtime pages never fail due to seed credentials.
 */
export function getEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

/**
 * Clears cached env (used in tests when process.env changes).
 */
export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}

/**
 * Returns the cryptographic signing secret, failing loudly if missing or weak.
 */
export function getAuthSecret(): string {
  const secret = getEnv().AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET is missing or shorter than 32 characters. Set AUTH_SECRET in your environment.",
    );
  }
  return secret;
}

export function getSiteUrl(): string {
  return getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
}

export function hasDatabaseUrl(): boolean {
  const url = getEnv().DATABASE_URL;
  return Boolean(url && /^postgres(?:ql)?:\/\//i.test(url));
}

export function getAllowedDevOrigins(): string[] {
  const env = getEnv();
  return parseAllowedDevOrigins(env.DEV_ALLOWED_ORIGINS, env.NODE_ENV);
}

export function isMobileApiEnabled(): boolean {
  return getEnv().MOBILE_API_ENABLED;
}
