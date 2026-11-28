import crypto from "node:crypto";
import path from "node:path";
import multer from "multer";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export type AllowedExtension = ".pdf" | ".docx" | ".pptx";

// Keeps the uploaded file in memory only. It is never written to disk.
export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

// SHA-256 fingerprint of the file, used to reuse an earlier result for the same file.
export function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

// True when the first bytes match the real file type (PDF header or ZIP header).
function hasMagicBytes(ext: string, buffer: Buffer): boolean {
  if (ext === ".pdf") return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  return buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05);
}

// Checks size, extension and file contents before we try to read the file.
export function validateUploadedFile(
  filename: string,
  buffer: Buffer
): { ok: true; ext: AllowedExtension; sha256: string } | { ok: false; error: string } {
  const ext = path.extname(filename).toLowerCase();
  if (buffer.length === 0) return { ok: false, error: "This file is empty." };
  if (buffer.length > MAX_UPLOAD_BYTES) return { ok: false, error: "This file is over 10 MB." };
  if (![".pdf", ".docx", ".pptx"].includes(ext)) {
    return { ok: false, error: "Please choose a PDF, DOCX or PPTX file." };
  }
  if (!hasMagicBytes(ext, buffer)) {
    return { ok: false, error: `This file says ${ext} but its contents do not match.` };
  }
  return { ok: true, ext: ext as AllowedExtension, sha256: computeSha256(buffer) };
}
