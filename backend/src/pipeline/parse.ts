import JSZip from "jszip";
import mammoth from "mammoth";
import type { Chunk } from "../schemas.js";
import type { AllowedExtension } from "./upload.js";

const TIMEOUT_MS = 15_000;
const MAX_CHARS = 500_000;
const MAX_UNZIPPED_BYTES = 50 * 1024 * 1024;

// Rejects if the promise takes longer than `ms`.
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Reading the file took too long.")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Collapses whitespace and turns XML entities back into characters.
function cleanText(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// Turns a list of texts into numbered chunks, skipping empty ones and enforcing the size cap.
function toChunks(texts: string[], labelFor: (i: number) => string): Chunk[] {
  const chunks: Chunk[] = [];
  let total = 0;
  texts.forEach((raw, i) => {
    const text = cleanText(raw);
    if (!text) return;
    total += text.length;
    if (total > MAX_CHARS) throw new Error("This document has too much text.");
    chunks.push({ idx: chunks.length, label: labelFor(i), text });
  });
  return chunks;
}

// Number inside "ppt/slides/slide12.xml".
function slideNumber(name: string): number {
  return Number(name.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
}

// One chunk per slide, read from the slide XML files inside the PPTX zip.
async function parsePptx(buffer: Buffer): Promise<Chunk[]> {
  const zip = await JSZip.loadAsync(buffer);
  const names = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
    .sort((a, b) => slideNumber(a) - slideNumber(b));
  const texts: string[] = [];
  let unzipped = 0;
  for (const name of names) {
    const xml = await zip.files[name].async("string");
    unzipped += xml.length;
    if (unzipped > MAX_UNZIPPED_BYTES) throw new Error("This presentation is too large to read.");
    texts.push([...xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)].map((m) => m[1]).join(" "));
  }
  return toChunks(texts, (i) => `Slide ${slideNumber(names[i])}`);
}

// One chunk per heading section of a Word document.
async function parseDocx(buffer: Buffer): Promise<Chunk[]> {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const sections = html.split(/(?=<h[1-3][^>]*>)/i).map((s) => s.replace(/<[^>]+>/g, " "));
  return toChunks(sections, (i) => `Section ${i + 1}`);
}

// One chunk per PDF page.
async function parsePdf(buffer: Buffer): Promise<Chunk[]> {
  const pdfParse = (await import("pdf-parse")).default;
  const pages: string[] = [];
  await pdfParse(buffer, {
    // Called once per page: collects that page's text.
    pagerender: async (page: { getTextContent: () => Promise<{ items: Array<{ str?: string }> }> }) => {
      const content = await page.getTextContent();
      const text = content.items.map((item) => item.str ?? "").join(" ");
      pages.push(text);
      return text;
    },
  });
  return toChunks(pages, (i) => `Page ${i + 1}`);
}

// Reads a PDF, DOCX or PPTX into numbered text chunks (one per slide, page or section).
export async function parseDocumentToChunks(buffer: Buffer, ext: AllowedExtension): Promise<Chunk[]> {
  const readers = { ".pptx": parsePptx, ".docx": parseDocx, ".pdf": parsePdf };
  const chunks = await withTimeout(readers[ext](buffer), TIMEOUT_MS);
  if (chunks.length === 0) throw new Error("We could not find any readable text in this file.");
  return chunks;
}
