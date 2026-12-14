import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().optional().default(""),
  DIRECT_URL: z.string().optional().default(""),
  AUTH_SECRET: z.string().optional().default(""),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .url()
    .optional()
    .default("https://kashishsinghrai.vercel.app"),
  RESEND_API_KEY: z.string().optional().default(""),
  RESEND_FROM_EMAIL: z
    .string()
    .optional()
    .default("Portfolio Contact <onboarding@resend.dev>"),
  CONTACT_TO_EMAIL: z
    .string()
    .email()
    .optional()
    .default("kashishsingh.tech@gmail.com"),
  STORAGE_PROVIDER: z
    .enum(["local", "supabase", "cloudinary"])
    .optional()
    .default("local"),
  SUPABASE_URL: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  SUPABASE_STORAGE_BUCKET: z.string().optional().default("portfolio-media"),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Validates and returns parsed server environment variables.
 * Optional service variables default cleanly so static builds work offline.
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
