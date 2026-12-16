import { z } from "zod";

export const safeUrlSchema = z
  .string()
  .trim()
  .max(500, "URL must be 500 characters or fewer.")
  .refine(
    (val) => {
      if (val === "") return true;
      if (val.startsWith("/") && !val.startsWith("//")) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL must use http(s):// or start with /." },
  );

export const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug is required.")
  .max(140, "Slug must be 140 characters or fewer.")
  .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens.");

export const recordIdSchema = z
  .string()
  .trim()
  .min(1, "Record ID is required.")
  .max(120, "Record ID is invalid.")
  .regex(/^[a-zA-Z0-9_-]+$/, "Record ID contains unsupported characters.");

export const contentStatusSchema = z.enum(["DRAFT", "PUBLISHED"]);

export const skillLevelSchema = z.enum(["CORE", "COMFORTABLE", "LEARNING"]);

export const contactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter at least 2 characters.")
    .max(100, "Name must be 100 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(160),
  subject: z
    .string()
    .trim()
    .max(150, "Subject must be 150 characters or fewer."),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(4000, "Message must be 4000 characters or fewer."),
  website: z.string().max(200),
});

export const contactApiSchema = contactFormSchema.extend({
  subject: contactFormSchema.shape.subject.optional().default(""),
  website: contactFormSchema.shape.website.optional().default(""),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
