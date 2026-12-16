"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, ArrowLeft, KeyRound, Eye, EyeOff, Mail } from "lucide-react";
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
  const [notice, setNotice] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const [resetMode, setResetMode] = React.useState(false);
  const [otpSent, setOtpSent] = React.useState(false);
  const [resetOtp, setResetOtp] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showNewPassword, setShowNewPassword] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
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

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to request reset code.");
        return;
      }

      setOtpSent(true);
      setNotice(
        data.message ??
          "If an admin account matches this email, a 6-digit verification code has been sent.",
      );
    } catch {
      setError("Network error while requesting reset code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (newPassword.length < 14) {
      setError("New password must be at least 14 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Confirmation password does not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          otp: resetOtp,
          newPassword,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.success) {
        setError(data.error ?? "Invalid or expired reset code.");
        return;
      }

      setResetMode(false);
      setOtpSent(false);
      setResetOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setPassword("");
      setNotice(
        data.message ??
          "Password updated. Sign in with your new admin password.",
      );
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setSubmitting(false);
    }
  };

  if (resetMode) {
    return (
      <form
        method="post"
        onSubmit={otpSent ? handleResetPassword : handleRequestOtp}
        className="mt-8 space-y-5"
      >
        <div>
          <label
            htmlFor="reset-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Admin Email
          </label>
          <input
            id="reset-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={otpSent || submitting}
            placeholder="you@example.com"
            className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none disabled:opacity-60"
          />
        </div>

        {otpSent && (
          <>
            <div>
              <label
                htmlFor="reset-otp"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary"
              >
                <Mail className="h-3.5 w-3.5" />
                6-digit email verification code
              </label>
              <input
                id="reset-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                required
                value={resetOtp}
                onChange={(e) =>
                  setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="123456"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 font-mono text-base tracking-widest text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reset-new-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                New Password (min 14 characters)
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  name="newPassword"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={14}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={submitting}
                  placeholder="Strong passphrase (14+ chars)"
                  className="h-11 w-full rounded-xl border border-border bg-elevated/60 pl-4 pr-11 text-sm text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={
                    showNewPassword ? "Hide new password" : "Show new password"
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-foreground cursor-pointer"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Confirm New Password
              </label>
              <input
                id="reset-confirm-password"
                name="confirmPassword"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={14}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={submitting}
                placeholder="Re-enter new password"
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none disabled:opacity-60"
              />
            </div>
          </>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
          >
            {notice}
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
            ? otpSent
              ? "Resetting password..."
              : "Sending code..."
            : otpSent
              ? "Verify code & reset password"
              : "Send 6-digit code"}
        </Button>

        <div className="flex items-center justify-between text-xs text-muted">
          <button
            type="button"
            onClick={() => {
              setResetMode(false);
              setOtpSent(false);
              setResetOtp("");
              setError("");
              setNotice("");
            }}
            className="underline underline-offset-4 hover:text-foreground cursor-pointer"
          >
            Back to sign in
          </button>
          {otpSent && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleRequestOtp()}
              className="underline underline-offset-4 hover:text-foreground cursor-pointer disabled:opacity-60"
            >
              Resend code
            </button>
          )}
        </div>
      </form>
    );
  }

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
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor="admin-password"
            className="block text-xs font-semibold uppercase tracking-wider text-muted"
          >
            Password
          </label>
          {!totpRequired && (
            <button
              type="button"
              onClick={() => {
                setResetMode(true);
                setOtpSent(false);
                setError("");
                setNotice("");
              }}
              className="text-xs font-medium text-primary hover:underline underline-offset-4 cursor-pointer"
            >
              Forgot password?
            </button>
          )}
        </div>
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

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          {notice}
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
