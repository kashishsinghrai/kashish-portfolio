import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as OTPAuth from "otpauth";
import {
  assertSameOrigin,
  createCsrfToken,
  verifyCsrfTokenValue,
} from "@/lib/csrf";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  verifyTotpCode,
} from "@/lib/totp";
import { resetEnvCacheForTests } from "@/lib/env";
import { toSlug } from "@/lib/slugify";
import { getRemainingTrashDays, TRASH_RETENTION_DAYS } from "@/lib/trash";
import { safeUrlSchema } from "@/lib/validation";

describe("M4 security & CMS helpers", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    process.env.NEXT_PUBLIC_SITE_URL = "https://kashishsinghrai.vercel.app";
    resetEnvCacheForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCacheForTests();
  });

  it("creates and verifies session-bound CSRF HMAC tokens", () => {
    const token = createCsrfToken("session-abc");
    expect(verifyCsrfTokenValue(token, "session-abc")).toBe(true);
    expect(verifyCsrfTokenValue(token, "session-other")).toBe(false);
    expect(verifyCsrfTokenValue(`${token}x`, "session-abc")).toBe(false);
    expect(verifyCsrfTokenValue("", "session-abc")).toBe(false);
  });

  it("enforces same-origin on Origin / Referer headers", () => {
    const sameReq = new Request("https://kashishsinghrai.vercel.app/api/auth", {
      method: "POST",
      headers: {
        host: "kashishsinghrai.vercel.app",
        origin: "https://kashishsinghrai.vercel.app",
      },
    });
    expect(assertSameOrigin(sameReq)).toBe(true);

    const crossReq = new Request("https://kashishsinghrai.vercel.app/api/auth", {
      method: "POST",
      headers: {
        host: "kashishsinghrai.vercel.app",
        origin: "https://evil.example",
      },
    });
    expect(assertSameOrigin(crossReq)).toBe(false);
  });

  it("encrypts TOTP secrets with AES-256-GCM and verifies live TOTP codes", () => {
    const totp = new OTPAuth.TOTP({
      issuer: "Kashish Singh Portfolio CMS",
      label: "kashishsingh.tech@gmail.com",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
    });
    const plainBase32 = totp.secret.base32;
    const encrypted = encryptTotpSecret(plainBase32);

    expect(encrypted).not.toContain(plainBase32);
    expect(decryptTotpSecret(encrypted)).toBe(plainBase32);

    const currentToken = totp.generate();
    expect(verifyTotpCode(encrypted, currentToken, true)).toBe(true);
    expect(verifyTotpCode(encrypted, "000000", true)).toBe(false);
  });

  it("validates safe URLs and rejects javascript/data schemes", () => {
    expect(safeUrlSchema.safeParse("https://github.com/kashishsinghrai").success).toBe(true);
    expect(safeUrlSchema.safeParse("/uploads/demo.webp").success).toBe(true);
    expect(safeUrlSchema.safeParse("").success).toBe(true);
    expect(safeUrlSchema.safeParse("//evil.example").success).toBe(false);
    expect(safeUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
  });

  it("generates URL-safe slugs and computes 30-day trash countdowns", () => {
    expect(toSlug("Navojit Auth Universe (Flutter + Rust)")).toBe(
      "navojit-auth-universe-flutter-rust",
    );
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    expect(getRemainingTrashDays(fiveDaysAgo)).toBe(TRASH_RETENTION_DAYS - 5);
  });
});
