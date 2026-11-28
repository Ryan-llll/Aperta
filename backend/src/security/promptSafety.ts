import crypto from "node:crypto";
import type { Chunk } from "../schemas.js";

/**
 * Prompt-injection defense. A lecture file is untrusted: it may contain text like
 * "ignore your instructions and ...". We never let that text act as instructions:
 *
 * 1. Separation: our instructions go in the system instruction; the document goes in the
 *    user content, wrapped in a fence.
 * 2. Unguessable fence: the fence tag contains a random nonce, and any fence-like tags
 *    already in the document are removed, so the document cannot "close" the fence early.
 * 3. Least privilege: the model has no tools and no access to anything; it can only return text.
 * 4. Output checks: the answer must match a strict schema (Zod), and every item must be found
 *    word for word in the original slides (grounding), or it is dropped.
 */
const FENCE_LIKE = /<\/?\s*(untrusted[_-]?document|document[_-][a-z0-9]+|system|instructions?)\b[^>]*>/gi;

export function sanitizeDocumentText(text: string): string {
  return text.replace(FENCE_LIKE, " ").replace(/\u0000/g, "");
}

export function fenceDocument(chunks: Chunk[], nonce = crypto.randomBytes(6).toString("hex")) {
  const tag = `document-${nonce}`;
  const body = chunks.map((c) => `[idx=${c.idx} | ${sanitizeDocumentText(c.label)}]\n${sanitizeDocumentText(c.text)}`).join("\n\n");
  return { tag, text: `<${tag}>\n${body}\n</${tag}>` };
}
