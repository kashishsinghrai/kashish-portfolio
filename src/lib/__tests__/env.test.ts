import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getAuthSecret, getEnv, resetEnvCacheForTests } from "@/lib/env";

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

  it("defaults optional values safely", () => {
    process.env.AUTH_SECRET = "b".repeat(32);
    const parsed = getEnv();
    expect(parsed.STORAGE_PROVIDER).toBe("local");
    expect(parsed.CONTACT_TO_EMAIL).toBe("kashishsingh.tech@gmail.com");
  });
});
