import { z } from "zod";

export const MIN_ADMIN_PASSWORD_LENGTH = 14;

export const adminPasswordSchema = z
  .string()
  .min(
    MIN_ADMIN_PASSWORD_LENGTH,
    `Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`,
  );

const seedEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .trim()
    .min(1, "DATABASE_URL is required.")
    .refine(
      (val) => /^postgres(?:ql)?:\/\//i.test(val),
      "DATABASE_URL must be a valid PostgreSQL connection string.",
    ),
  ADMIN_EMAIL: z
    .string()
    .trim()
    .email("ADMIN_EMAIL must be a valid email address."),
  ADMIN_PASSWORD: adminPasswordSchema,
});

export interface SeedEnv {
  DATABASE_URL: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
}

/**
 * Validates environment variables needed solely by CLI seed scripts.
 */
export function parseSeedEnv(env: Record<string, string | undefined>): SeedEnv {
  const parsed = seedEnvSchema.safeParse(env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid seed environment configuration:\n${formatted}`,
    );
  }
  return {
    DATABASE_URL: parsed.data.DATABASE_URL,
    ADMIN_EMAIL: parsed.data.ADMIN_EMAIL.toLowerCase(),
    ADMIN_PASSWORD: parsed.data.ADMIN_PASSWORD,
  };
}
