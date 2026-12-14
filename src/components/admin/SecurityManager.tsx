"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, KeyRound, LogOut, QrCode, Lock } from "lucide-react";
import {
  beginTotpSetupAction,
  changePasswordAction,
  disableTotpAction,
  enableTotpAction,
  signOutEverywhereAction,
} from "@/lib/actions/auth";
import { getClientCsrfToken } from "@/lib/client-csrf";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DataToolsSection } from "@/components/admin/DataToolsSection";

interface SecurityStatus {
  email: string;
  totpEnabled: boolean;
  activeSessions: number;
  dbAvailable: boolean;
}

export function SecurityManager({
  initialStatus,
}: {
  initialStatus: SecurityStatus;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [totpEnabled, setTotpEnabled] = React.useState(
    initialStatus.totpEnabled,
  );
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [pwSaving, setPwSaving] = React.useState(false);

  const [totpSetup, setTotpSetup] = React.useState<{
    secretBase32: string;
    encryptedSecret: string;
    qrDataUrl: string;
  } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = React.useState("");
  const [disablePw, setDisablePw] = React.useState("");
  const [totpBusy, setTotpBusy] = React.useState(false);

  const [signOutAllOpen, setSignOutAllOpen] = React.useState(false);
  const [signingOutAll, setSigningOutAll] = React.useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords do not match",
        description: "Confirm password must match the new password.",
        variant: "error",
      });
      return;
    }

    setPwSaving(true);
    try {
      await changePasswordAction({
        currentPassword,
        newPassword,
        csrfToken: getClientCsrfToken(),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({
        title: "Password updated",
        description: "Your admin password was hashed with Argon2id and saved.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Could not change password",
        description:
          err instanceof Error ? err.message : "Check current password.",
        variant: "error",
      });
    } finally {
      setPwSaving(false);
    }
  };

  const handleStartTotp = async () => {
    setTotpBusy(true);
    try {
      const setup = await beginTotpSetupAction(getClientCsrfToken());
      setTotpSetup(setup);
      setTotpVerifyCode("");
    } catch (err) {
      toast({
        title: "Could not start 2FA setup",
        description: err instanceof Error ? err.message : "Try refreshing.",
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpSetup) return;
    setTotpBusy(true);
    try {
      await enableTotpAction({
        encryptedSecret: totpSetup.encryptedSecret,
        code: totpVerifyCode,
        csrfToken: getClientCsrfToken(),
      });
      setTotpEnabled(true);
      setTotpSetup(null);
      setTotpVerifyCode("");
      toast({
        title: "Two-factor authentication enabled",
        description: "Future sign-ins will require a 6-digit TOTP code.",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Invalid code",
        description: err instanceof Error ? err.message : "Verify code again.",
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true);
    try {
      await disableTotpAction({
        password: disablePw,
        csrfToken: getClientCsrfToken(),
      });
      setTotpEnabled(false);
      setDisablePw("");
      toast({
        title: "Two-factor authentication disabled",
        variant: "info",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not disable 2FA",
        description: err instanceof Error ? err.message : "Invalid password.",
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleSignOutEverywhere = async () => {
    setSigningOutAll(true);
    try {
      await signOutEverywhereAction(getClientCsrfToken());
      toast({
        title: "All sessions revoked",
        description: "Sign in again to continue.",
        variant: "info",
      });
      router.push("/admin/login");
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not revoke sessions",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "error",
      });
      setSigningOutAll(false);
      setSignOutAllOpen(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Security & Sessions
          </h1>
          <p className="mt-1 text-sm text-muted">
            Account <span className="font-mono text-foreground">{initialStatus.email}</span> ·{" "}
            {initialStatus.activeSessions} active server-side session
            {initialStatus.activeSessions === 1 ? "" : "s"}
          </p>
        </div>

        <Badge variant={totpEnabled ? "accent" : "outline"}>
          <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
          {totpEnabled ? "2FA Enabled" : "2FA Optional (Off)"}
        </Badge>
      </div>

      {!initialStatus.dbAvailable && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          Database unreachable. Security changes cannot be saved until PostgreSQL is online.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Password Change */}
        <section className="surface-card p-6">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" />
            <h2 className="font-display text-lg font-bold text-foreground">
              Change Password
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted">
            Minimum 12 characters. Stored with Argon2id hashing.
          </p>

          <form onSubmit={handlePasswordChange} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="sec-cur-pw"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Current password
              </label>
              <input
                id="sec-cur-pw"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sec-new-pw"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                New password
              </label>
              <input
                id="sec-new-pw"
                type="password"
                minLength={12}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sec-conf-pw"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Confirm new password
              </label>
              <input
                id="sec-conf-pw"
                type="password"
                minLength={12}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-elevated/60 px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <Button type="submit" disabled={pwSaving || !initialStatus.dbAvailable}>
              {pwSaving ? "Updating..." : "Update password"}
            </Button>
          </form>
        </section>

        {/* TOTP Two-Factor Auth */}
        <section className="surface-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            <h2 className="font-display text-lg font-bold text-foreground">
              Two-Factor Authentication (TOTP)
            </h2>
          </div>
          <p className="text-sm text-muted">
            Add an authenticator app code (Google Authenticator, 1Password, Aegis) as a second verification step at sign-in.
          </p>

          {!totpEnabled && !totpSetup && (
            <Button
              type="button"
              variant="secondary"
              disabled={totpBusy || !initialStatus.dbAvailable}
              onClick={handleStartTotp}
            >
              <QrCode className="h-4 w-4" />
              {totpBusy ? "Generating secret..." : "Set up TOTP 2FA"}
            </Button>
          )}

          {!totpEnabled && totpSetup && (
            <form onSubmit={handleEnableTotp} className="space-y-4 rounded-xl border border-border bg-elevated/40 p-4">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={totpSetup.qrDataUrl}
                  alt="QR code for authenticator app"
                  width={136}
                  height={136}
                  className="rounded-xl border border-border bg-white p-1.5"
                />
                <div className="min-w-0 space-y-1.5 text-xs">
                  <p className="font-semibold text-foreground">
                    1. Scan the QR code with your authenticator app
                  </p>
                  <p className="text-muted">Or enter the manual setup key:</p>
                  <code className="block break-all rounded-lg border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-primary">
                    {totpSetup.secretBase32}
                  </code>
                </div>
              </div>

              <div>
                <label
                  htmlFor="totp-verify"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  2. Enter 6-digit code to activate
                </label>
                <input
                  id="totp-verify"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={totpVerifyCode}
                  onChange={(e) =>
                    setTotpVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="123456"
                  className="h-11 w-full rounded-xl border border-border bg-surface px-4 font-mono text-base tracking-widest text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={totpBusy}>
                  {totpBusy ? "Verifying..." : "Verify & enable 2FA"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setTotpSetup(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {totpEnabled && (
            <form onSubmit={handleDisableTotp} className="space-y-3 rounded-xl border border-border bg-elevated/40 p-4">
              <p className="text-xs font-semibold text-foreground">
                2FA is active on this account. Enter your password to disable it:
              </p>
              <input
                type="password"
                required
                value={disablePw}
                onChange={(e) => setDisablePw(e.target.value)}
                placeholder="Current password"
                aria-label="Current password to disable 2FA"
                className="h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <Button type="submit" variant="danger" size="sm" disabled={totpBusy}>
                {totpBusy ? "Disabling..." : "Disable 2FA"}
              </Button>
            </form>
          )}
        </section>
      </div>

      {/* Session revocation */}
      <section className="surface-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">
            Sign out everywhere
          </h2>
          <p className="mt-1 text-sm text-muted">
            Immediately revoke all active database sessions across all browsers and phones, including this one.
          </p>
        </div>
        <Button
          type="button"
          variant="danger"
          disabled={!initialStatus.dbAvailable}
          onClick={() => setSignOutAllOpen(true)}
        >
          <LogOut className="h-4 w-4" />
          Sign out everywhere
        </Button>
      </section>

      <DataToolsSection dbAvailable={initialStatus.dbAvailable} />

      <ConfirmDialog
        open={signOutAllOpen}
        onOpenChange={setSignOutAllOpen}
        title="Revoke all sessions?"
        description="Every signed-in browser or phone session will stop working immediately and you will be redirected to sign in."
        confirmLabel="Revoke all sessions"
        loading={signingOutAll}
        onConfirm={handleSignOutEverywhere}
      />
    </div>
  );
}
