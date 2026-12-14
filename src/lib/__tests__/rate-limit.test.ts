import { describe, it, expect, beforeEach } from "vitest";
import {
  checkRateLimit,
  resetMemoryRateLimitForTests,
} from "@/lib/rate-limit";

describe("rate limiter", () => {
  beforeEach(() => {
    resetMemoryRateLimitForTests();
    delete process.env.DATABASE_URL;
  });

  it("allows up to the configured limit and blocks subsequent hits", async () => {
    const key = "contact:test-ip";
    for (let i = 0; i < 5; i++) {
      const res = await checkRateLimit(key, 5, 3600);
      expect(res.allowed).toBe(true);
    }
    const blocked = await checkRateLimit(key, 5, 3600);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
