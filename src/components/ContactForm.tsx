"use client";

import * as React from "react";
import { useForm, type Resolver } from "react-hook-form";
import { Send, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { ContactFormValues } from "@/lib/validation";

const lazyContactResolver: Resolver<ContactFormValues> = async (
  values,
  context,
  options,
) => {
  const [{ zodResolver }, { contactFormSchema }] = await Promise.all([
    import("@hookform/resolvers/zod"),
    import("@/lib/validation"),
  ]);
  return zodResolver(contactFormSchema)(values, context, options);
};

export function ContactForm({
  contactEmail = "kashishsingh.tech@gmail.com",
}: {
  contactEmail?: string;
}) {
  const { toast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: lazyContactResolver,
    defaultValues: {
      name: "",
      email: "",
      subject: "",
      message: "",
      website: "",
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setServerError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.success) {
        const msg = data.error || "Failed to send message.";
        setServerError(msg);
        toast({ title: "Could not send message", description: msg, variant: "error" });
        return;
      }

      setSubmitted(true);
      reset();
      toast({
        title: "Message sent",
        description: data.message || "Thanks for reaching out.",
        variant: "success",
      });
    } catch {
      const msg = `Network error. Please email ${contactEmail} directly.`;
      setServerError(msg);
      toast({ title: "Request failed", description: msg, variant: "error" });
    }
  };

  if (submitted) {
    return (
      <div className="surface-card space-y-4 p-6 sm:p-8">
        <div className="flex items-center gap-3 text-accent">
          <CheckCircle2 className="h-6 w-6 shrink-0" />
          <h3 className="text-lg font-bold text-foreground">Message received</h3>
        </div>
        <p className="text-sm text-muted">
          Thanks for getting in touch. You can also reach me directly at{" "}
          <a
            href={`mailto:${contactEmail}`}
            className="font-medium text-primary hover:underline"
          >
            {contactEmail}
          </a>
          .
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setSubmitted(false)}
        >
          Send another message
        </Button>
      </div>
    );
  }

  const inputCls =
    "w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:border-primary focus:outline-none";

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="surface-card space-y-4 p-6 sm:p-8"
    >
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          {serverError}
        </div>
      )}

      {/* Honeypot field hidden from assistive tech and visual layout */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register("website")}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Name
          </label>
          <input
            id="contact-name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            className={inputCls}
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          {errors.name && (
            <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Email
          </label>
          <input
            id="contact-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            className={inputCls}
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-subject"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Subject (optional)
        </label>
        <input
          id="contact-subject"
          type="text"
          placeholder="Internship inquiry / Project collaboration"
          className={inputCls}
          {...register("subject")}
        />
        {errors.subject && (
          <p className="mt-1 text-xs text-danger">{errors.subject.message}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Message
        </label>
        <textarea
          id="contact-message"
          rows={5}
          placeholder="Tell me about the role, team, or project..."
          className={inputCls}
          aria-invalid={Boolean(errors.message)}
          {...register("message")}
        />
        {errors.message && (
          <p className="mt-1 text-xs text-danger">{errors.message.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <Button type="submit" disabled={isSubmitting}>
          <Send className="h-4 w-4" />
          <span>{isSubmitting ? "Sending..." : "Send message"}</span>
        </Button>

        <p className="text-xs text-muted">
          Prefer email?{" "}
          <a
            href={`mailto:${contactEmail}`}
            className="font-medium text-primary hover:underline"
          >
            {contactEmail}
          </a>
        </p>
      </div>
    </form>
  );
}
