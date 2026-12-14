import { z } from "zod";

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
