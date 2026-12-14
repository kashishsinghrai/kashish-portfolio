import "server-only";
import crypto from "crypto";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { getAuthSecret } from "@/lib/env";

function deriveTotpKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`totp-enc:${getAuthSecret()}`)
    .digest();
}

export function encryptTotpSecret(plainBase32: string): string {
  const key = deriveTotpKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainBase32, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptTotpSecret(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted TOTP secret.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveTotpKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export async function createTotpEnrollment(email: string): Promise<{
  secretBase32: string;
  encryptedSecret: string;
  otpauthUrl: string;
  qrDataUrl: string;
}> {
  const totp = new OTPAuth.TOTP({
    issuer: "Kashish Singh Portfolio CMS",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
  });

  const secretBase32 = totp.secret.base32;
  const otpauthUrl = totp.toString();
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
    width: 220,
    margin: 2,
  });

  return {
    secretBase32,
    encryptedSecret: encryptTotpSecret(secretBase32),
    otpauthUrl,
    qrDataUrl,
  };
}

export function verifyTotpCode(
  secretOrEncrypted: string,
  code: string,
  encrypted = true,
): boolean {
  try {
    const cleanCode = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) return false;

    const secretBase32 = encrypted
      ? decryptTotpSecret(secretOrEncrypted)
      : secretOrEncrypted;

    const totp = new OTPAuth.TOTP({
      issuer: "Kashish Singh Portfolio CMS",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });

    const delta = totp.validate({ token: cleanCode, window: 1 });
    return delta !== null;
  } catch {
    return false;
  }
}
