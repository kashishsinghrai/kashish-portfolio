import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  getAuthSecret,
  getEnv,
  isMobileApiEnabled,
  resetEnvCacheForTests,
} from "@/lib/env";
import { parseSeedEnv } from "@/lib/seed-env";
import { parseAllowedDevOrigins } from "@/lib/dev-origins";

describe("env validation", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetEnvCacheForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCacheForTests();
  });

  it("throws when AUTH_SECRET is missing", () => {
    delete process.env.AUTH_SECRET;
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET/);
  });

  it("throws when AUTH_SECRET is shorter than 32 characters", () => {
    process.env.AUTH_SECRET = "short-secret";
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET/);
  });

  it("returns AUTH_SECRET when >= 32 characters", () => {
    const valid = "a".repeat(32);
    process.env.AUTH_SECRET = valid;
    expect(getAuthSecret()).toBe(valid);
  });

  it("does not validate seed-only ADMIN_PASSWORD or ADMIN_EMAIL at runtime", () => {
    process.env.AUTH_SECRET = "b".repeat(32);
    process.env.ADMIN_PASSWORD = "7chars!";
    process.env.ADMIN_EMAIL = "not-an-email";
    process.env.CONTACT_TO_EMAIL = "";
    const parsed = getEnv();
    expect(parsed.STORAGE_PROVIDER).toBe("local");
    expect(parsed.CONTACT_TO_EMAIL).toBe("kashishsingh.tech@gmail.com");
  });

  it("enforces >= 14 character ADMIN_PASSWORD in seed env helper", () => {
    expect(() =>
      parseSeedEnv({
        DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/db",
        ADMIN_EMAIL: "kashishsingh.tech@gmail.com",
        ADMIN_PASSWORD: "too-short-12",
      }),
    ).toThrow(/at least 14 characters/i);

    const ok = parseSeedEnv({
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/db",
      ADMIN_EMAIL: "KashishSingh.Tech@gmail.com",
      ADMIN_PASSWORD: "ValidLongSeedPassword#2026",
    });
    expect(ok.ADMIN_EMAIL).toBe("kashishsingh.tech@gmail.com");
  });

  it("parses DEV_ALLOWED_ORIGINS only in development mode", () => {
    expect(
      parseAllowedDevOrigins(
        "http://172.17.32.1:3000, 192.168.1.50 , 172.17.32.1",
        "development",
        ["127.0.0.1"],
      ),
    ).toEqual(["127.0.0.1", "172.17.32.1", "192.168.1.50"]);
    expect(
      parseAllowedDevOrigins("172.17.32.1", "production", ["127.0.0.1"]),
    ).toEqual([]);
    expect(
      parseAllowedDevOrigins("172.17.32.1", "test", ["127.0.0.1"]),
    ).toEqual([]);
  });

  it("defaults MOBILE_API_ENABLED to false and parses explicit truthy values", () => {
    delete process.env.MOBILE_API_ENABLED;
    expect(isMobileApiEnabled()).toBe(false);

    process.env.MOBILE_API_ENABLED = "false";
    resetEnvCacheForTests();
    expect(isMobileApiEnabled()).toBe(false);

    process.env.MOBILE_API_ENABLED = "true";
    resetEnvCacheForTests();
    expect(isMobileApiEnabled()).toBe(true);
  });

  it("defaults MAIL_FROM to onboarding@resend.dev and supports ADMIN_RESET_EMAIL", () => {
    delete process.env.MAIL_FROM;
    delete process.env.ADMIN_RESET_EMAIL;
    resetEnvCacheForTests();
    const defaults = getEnv();
    expect(defaults.MAIL_FROM).toBe("onboarding@resend.dev");
    expect(defaults.ADMIN_RESET_EMAIL).toBeUndefined();

    process.env.MAIL_FROM = "Kashish Admin <noreply@navojit.in>";
    process.env.ADMIN_RESET_EMAIL = "owner-backup@example.com";
    resetEnvCacheForTests();
    const configured = getEnv();
    expect(configured.MAIL_FROM).toBe("Kashish Admin <noreply@navojit.in>");
    expect(configured.ADMIN_RESET_EMAIL).toBe("owner-backup@example.com");
  });
});
