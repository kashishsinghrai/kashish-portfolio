import "server-only";
import { Resend } from "resend";
import { getEnv } from "@/lib/env";

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  from?: string;
  replyTo?: string;
}

export function isEmailDeliveryConfigured(): boolean {
  return Boolean(getEnv().RESEND_API_KEY.trim());
}

/**
 * Dispatches transactional mail through the configured Resend provider without throwing raw SDK objects.
 */
export async function sendTransactionalEmail(
  input: SendEmailInput,
): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const env = getEnv();
  if (!env.RESEND_API_KEY.trim()) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  try {
    const resend = new Resend(env.RESEND_API_KEY);
    const result = await resend.emails.send({
      from: input.from || env.MAIL_FROM || "onboarding@resend.dev",
      to: input.to,
      subject: input.subject,
      text: input.text,
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    });

    if (
      result &&
      typeof result === "object" &&
      "error" in result &&
      result.error
    ) {
      return {
        ok: false,
        error: result.error.message || "Email provider rejected the message.",
      };
    }

    const id =
      result &&
      typeof result === "object" &&
      "data" in result &&
      result.data &&
      typeof result.data === "object" &&
      "id" in result.data &&
      typeof result.data.id === "string"
        ? result.data.id
        : undefined;

    return { ok: true, id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Email send failed.",
    };
  }
}
