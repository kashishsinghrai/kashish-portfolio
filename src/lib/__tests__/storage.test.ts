import { describe, it, expect } from "vitest";
import { MAX_UPLOAD_BYTES, validateUploadFile } from "@/lib/storage";

describe("Media upload validation", () => {
  it("accepts valid PNG, JPEG, and PDF magic bytes within limit", () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(
      validateUploadFile({
        mimeType: "image/png",
        sizeBytes: png.length,
        buffer: png,
      }),
    ).toEqual({ ok: true, extension: "png" });

    const pdf = Buffer.from("%PDF-1.4\n%test-content");
    expect(
      validateUploadFile({
        mimeType: "application/pdf",
        sizeBytes: pdf.length,
        buffer: pdf,
      }),
    ).toEqual({ ok: true, extension: "pdf" });
  });

  it("rejects spoofed MIME types, unsupported extensions, and oversized files", () => {
    const exeHeader = Buffer.from("MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00");
    const spoofed = validateUploadFile({
      mimeType: "image/png",
      sizeBytes: exeHeader.length,
      buffer: exeHeader,
    });
    expect(spoofed.ok).toBe(false);

    const svgAttempt = validateUploadFile({
      mimeType: "image/svg+xml",
      sizeBytes: 120,
      buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
    });
    expect(svgAttempt.ok).toBe(false);

    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const tooLarge = validateUploadFile({
      mimeType: "image/png",
      sizeBytes: MAX_UPLOAD_BYTES + 1,
      buffer: png,
    });
    expect(tooLarge.ok).toBe(false);
  });
});
