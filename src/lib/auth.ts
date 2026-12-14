import "server-only";
import crypto from "crypto";
import * as argon2 from "argon2";
import { getAuthSecret } from "@/lib/env";

const TOKEN_EXPIRY_SECONDS = 60 * 60 * 24; // 24 hours

export interface SessionTokenPayload {
  sub: string;
  email: string;
  sid?: string;
  role: string;
  jti: string;
  iat: number;
  exp: number;
}

function base64urlEncode(input: string | Buffer): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf-8") : input;
  return buf.toString("base64url");
}

function base64urlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf-8");
}

function signData(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

/**
 * Signs an HMAC-SHA256 JWT using the validated server AUTH_SECRET.
 */
export function signSessionToken(input: {
  sub: string;
  email: string;
  role?: string;
  sid?: string;
  expiresInSeconds?: number;
}): string {
  const secret = getAuthSecret();
  const now = Math.floor(Date.now() / 1000);
  const ttl = input.expiresInSeconds ?? TOKEN_EXPIRY_SECONDS;

  const header = base64urlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload: SessionTokenPayload = {
    sub: input.sub,
    email: input.email,
    role: input.role ?? "OWNER",
    ...(input.sid ? { sid: input.sid } : {}),
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + ttl,
  };
  const body = base64urlEncode(JSON.stringify(payload));
  const signature = signData(`${header}.${body}`, secret);
  return `${header}.${body}.${signature}`;
}

/**
 * Verifies JWT structure, algorithm header, timing-safe HMAC signature, and expiry.
 */
export function verifySessionToken(token: string): SessionTokenPayload | null {
  try {
    const secret = getAuthSecret();
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    if (!encodedHeader || !encodedPayload || !encodedSignature) return null;

    const header = JSON.parse(base64urlDecode(encodedHeader)) as {
      alg?: unknown;
      typ?: unknown;
    };
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;

    const expectedSig = signData(`${encodedHeader}.${encodedPayload}`, secret);
    const expectedBuf = Buffer.from(expectedSig, "utf-8");
    const actualBuf = Buffer.from(encodedSignature, "utf-8");
    if (
      expectedBuf.length !== actualBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      return null;
    }

    const payload = JSON.parse(
      base64urlDecode(encodedPayload),
    ) as Partial<SessionTokenPayload>;

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.exp !== "number" ||
      now >= payload.exp
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      sid: typeof payload.sid === "string" ? payload.sid : undefined,
      role: typeof payload.role === "string" ? payload.role : "OWNER",
      jti: typeof payload.jti === "string" ? payload.jti : "",
      iat: typeof payload.iat === "number" ? payload.iat : 0,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

/**
 * Hashes passwords with Argon2id.
 */
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

/**
 * Verifies a password against an Argon2 hash safely.
 */
export async function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}
