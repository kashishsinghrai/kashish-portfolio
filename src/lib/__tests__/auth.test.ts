import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth";
import { resetEnvCacheForTests } from "@/lib/env";

describe("auth crypto", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    resetEnvCacheForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCacheForTests();
  });

  it("hashes and verifies passwords with argon2id", async () => {
    const hash = await hashPassword("StrongPass#2026");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "StrongPass#2026")).toBe(true);
    expect(await verifyPassword(hash, "WrongPass")).toBe(false);
  });

  it("signs and verifies valid JWT session tokens", () => {
    const token = signSessionToken({
      sub: "user-123",
      email: "kashishsingh.tech@gmail.com",
      role: "OWNER",
    });
    const payload = verifySessionToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.sub).toBe("user-123");
    expect(payload?.email).toBe("kashishsingh.tech@gmail.com");
  });

  it("rejects tampered tokens and expired tokens", () => {
    const token = signSessionToken({
      sub: "user-123",
      email: "kashishsingh.tech@gmail.com",
    });
    const [h, p, s] = token.split(".");
    const tampered = `${h}.${p}.${s?.slice(0, -1)}X`;
    expect(verifySessionToken(tampered)).toBeNull();

    const expired = signSessionToken({
      sub: "user-123",
      email: "kashishsingh.tech@gmail.com",
      expiresInSeconds: -10,
    });
    expect(verifySessionToken(expired)).toBeNull();
  });
});
