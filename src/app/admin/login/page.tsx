"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, ArrowLeft, KeyRound, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ThemeToggle";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/admin") || raw.startsWith("//")) {
    return "/admin";
  }
  return raw;
}

const emptySubscribe = () => () => {};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const hydrated = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [totpRequired, setTotpRequired] = React.useState(false);
  const [totpCode, setTotpCode] = React.useState("");
  const [error, setError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(totpRequired ? { totpCode } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        requiresTotp?: boolean;
        error?: string;
      };

      if (data.requiresTotp && !data.success) {
        setTotpRequired(true);
        if (totpCode) {
          setError(data.error ?? "Invalid authentication code.");
        }
        setSubmitting(false);
        return;
      }

      if (!res.ok || !data.success) {
        setError(data.error ?? "Invalid credentials.");
        setSubmitting(false);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error while signing in. Check database connectivity.");
      setSubmitting(false);
    }
  };

  return (
    <form method="post" onSubmit={handleSubmit} className="mt-8 space-y-5">
      <div>
        <label
          htmlFor="admin-email"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Email
        </label>
        <input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={totpRequired || submitting}
          placeholder="you@example.com"
          className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none disabled:opacity-60"
        />
      </div>

      <div>
        <label
          htmlFor="admin-password"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="admin-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={totpRequired || submitting}
            placeholder="••••••••••••"
            className="h-11 w-full rounded-xl border border-border bg-elevated/60 pl-4 pr-11 text-sm text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-foreground cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {totpRequired && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-2">
          <label
            htmlFor="admin-totp"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary"
          >
            <KeyRound className="h-3.5 w-3.5" />
            6-digit authenticator code
          </label>
          <input
            id="admin-totp"
            name="totpCode"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoFocus
            required
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="123456"
            className="h-11 w-full rounded-xl border border-border bg-surface px-4 font-mono text-base tracking-widest text-foreground focus:border-primary focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setTotpRequired(false);
              setTotpCode("");
              setError("");
            }}
            className="text-xs text-muted hover:text-foreground underline underline-offset-4 cursor-pointer"
          >
            Use a different account
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      <Button
        type="submit"
        disabled={!hydrated || submitting}
        className="w-full"
      >
        {submitting
          ? "Signing in..."
          : totpRequired
            ? "Verify code & sign in"
            : "Sign in to CMS"}
      </Button>
    </form>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to portfolio
        </Link>
        <ThemeToggle />
      </div>

      <main className="mx-auto my-10 w-full max-w-md">
        <div className="surface-card p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-elevated text-primary">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground">
            Admin sign in
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Private content workspace for managing projects, skills, posts, and site settings.
          </p>

          <React.Suspense
            fallback={
              <div className="mt-8 space-y-4">
                <div className="h-11 rounded-xl bg-elevated/60" />
                <div className="h-11 rounded-xl bg-elevated/60" />
                <div className="h-11 rounded-xl bg-elevated/60" />
              </div>
            }
          >
            <LoginForm />
          </React.Suspense>
        </div>
      </main>

      <p className="mx-auto w-full max-w-md text-center text-xs text-muted">
        Single-owner authentication · HttpOnly session + CSRF protection
      </p>
    </div>
  );
}
