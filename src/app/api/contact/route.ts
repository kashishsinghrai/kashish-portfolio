import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";
import { getEnv } from "@/lib/env";
import { sendTransactionalEmail } from "@/lib/mailer";
import {
  checkRateLimit,
  extractClientIp,
  hashClientIp,
} from "@/lib/rate-limit";
import { contactApiSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const raw: unknown = await req.json().catch(() => null);
    const parsed = contactApiSchema.safeParse(raw);

    if (!parsed.success) {
      return Response.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Please check the form fields and try again.",
        },
        { status: 400 },
      );
    }

    // Honeypot check: silently accept spam traps without storing or emailing.
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return Response.json({
        success: true,
        message: "Thank you. Your message has been received.",
      });
    }

    const ipHash = hashClientIp(extractClientIp(req));
    const rl = await checkRateLimit(`contact:${ipHash}`, 5, 60 * 60);
    if (!rl.allowed) {
      return Response.json(
        {
          error: `Too many messages sent. Please wait ${Math.ceil(rl.retryAfterSeconds / 60)} minutes or email directly.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        },
      );
    }

    let persisted = false;
    if (hasDatabaseUrl()) {
      try {
        await prisma.message.create({
          data: {
            name: parsed.data.name,
            email: parsed.data.email,
            subject: parsed.data.subject || null,
            body: parsed.data.message,
            ipHash,
            status: "PUBLISHED",
          },
        });
        persisted = true;
      } catch (err) {
        console.warn(
          "[contact] Database save skipped:",
          err instanceof Error ? err.message : "DB error",
        );
      }
    }

    const env = getEnv();
    let emailed = false;
    if (env.RESEND_API_KEY) {
      const sent = await sendTransactionalEmail({
        from:
          env.MAIL_FROM !== "onboarding@resend.dev"
            ? env.MAIL_FROM
            : env.RESEND_FROM_EMAIL,
        to: env.CONTACT_TO_EMAIL,
        replyTo: parsed.data.email,
        subject: parsed.data.subject
          ? `[Portfolio] ${parsed.data.subject}`
          : `[Portfolio] Message from ${parsed.data.name}`,
        text: [
          `From: ${parsed.data.name} <${parsed.data.email}>`,
          parsed.data.subject ? `Subject: ${parsed.data.subject}` : null,
          "",
          parsed.data.message,
        ]
          .filter((l) => l !== null)
          .join("\n"),
      });
      if (sent.ok) {
        emailed = true;
      } else {
        console.warn("[contact] Email notification failed:", sent.error);
      }
    }

    if (!persisted && !emailed) {
      return Response.json(
        {
          error:
            "Message delivery is currently unavailable. Please email kashishsingh.tech@gmail.com directly.",
        },
        { status: 503 },
      );
    }

    return Response.json({
      success: true,
      message: "Message sent! Thanks for reaching out.",
    });
  } catch (err) {
    console.error("[contact] Unexpected error:", err);
    return Response.json(
      { error: "Unable to send message right now." },
      { status: 500 },
    );
  }
}
