import crypto from "node:crypto";
import path from "node:path";
import multer from "multer";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export type AllowedExtension = ".pdf" | ".docx" | ".pptx";

const ALLOWED_EXTENSIONS = new Set<string>([".pdf", ".docx", ".pptx"]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Validates both file extension AND magic bytes:
 * - .pdf must start with "%PDF-"
 * - .docx / .pptx must start with ZIP signature "PK\x03\x04" (or empty zip "PK\x05\x06")
 */
export function validateUploadedFile(
  filename: string,
  buffer: Buffer
): { ok: true; ext: AllowedExtension; sha256: string } | { ok: false; error: string } {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "File exceeds the 10 MB limit." };
  }

  const ext = path.extname(filename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: "Unsupported file type. Please upload a PDF, DOCX, or PPTX file.",
    };
  }

  if (ext === ".pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      return {
        ok: false,
        error: "File extension is .pdf, but file contents do not match a valid PDF header.",
      };
    }
  } else {
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
        (buffer[2] === 0x05 && buffer[3] === 0x06));
    if (!isZip) {
      return {
        ok: false,
        error: `File extension is ${ext}, but file contents do not match a valid Office archive.`,
      };
    }
  }

  return {
    ok: true,
    ext: ext as AllowedExtension,
    sha256: computeSha256(buffer),
  };
}
