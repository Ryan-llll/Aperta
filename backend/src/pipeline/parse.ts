import JSZip from "jszip";
import mammoth from "mammoth";
import type { Chunk } from "../schemas.js";
import type { AllowedExtension } from "./upload.js";

const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_EXTRACTED_CHARS = 500_000;
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024; // 50 MB zip-bomb guard

export interface ParseOptions {
  timeoutMs?: number;
  maxExtractedChars?: number;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function parsePptx(buffer: Buffer, maxChars: number): Promise<Chunk[]> {
  const zip = await JSZip.loadAsync(buffer);
  const slideEntries = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  if (slideEntries.length === 0) {
    throw new Error("No slides found inside PPTX archive.");
  }

  let totalUncompressed = 0;
  let totalChars = 0;
  const chunks: Chunk[] = [];

  for (let i = 0; i < slideEntries.length; i++) {
    const entry = zip.files[slideEntries[i]];
    const xml = await entry.async("string");
    totalUncompressed += Buffer.byteLength(xml, "utf8");
    if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
      throw new Error("PPTX uncompressed content exceeds safety limit.");
    }

    const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g));
    const text = decodeXmlEntities(matches.map((m) => m[1]).join(" "));
    if (!text) continue;

    totalChars += text.length;
    if (totalChars > maxChars) {
      throw new Error("Extracted text exceeds maximum character limit.");
    }

    const slideNum = slideEntries[i].match(/slide(\d+)\.xml/i)?.[1] ?? String(i + 1);
    chunks.push({
      idx: chunks.length,
      label: `Slide ${slideNum}`,
      text,
    });
  }

  return chunks;
}

async function parseDocx(buffer: Buffer, maxChars: number): Promise<Chunk[]> {
  const result = await mammoth.convertToHtml({ buffer });
  const html = result.value ?? "";
  // Split into heading-based sections when h1/h2/h3 exist, otherwise paragraphs
  const rawSections = html
    .split(/(?=<h[1-3][^>]*>)/i)
    .map((block) =>
      block
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((s) => s.length > 0);

  const chunks: Chunk[] = [];
  let totalChars = 0;

  const sections =
    rawSections.length > 0
      ? rawSections
      : [
          html
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim(),
        ].filter(Boolean);

  for (let i = 0; i < sections.length; i++) {
    const text = sections[i];
    totalChars += text.length;
    if (totalChars > maxChars) {
      throw new Error("Extracted text exceeds maximum character limit.");
    }
    chunks.push({
      idx: i,
      label: `Section ${i + 1}`,
      text,
    });
  }

  return chunks;
}

async function parsePdf(buffer: Buffer, maxChars: number): Promise<Chunk[]> {
  // Dynamic import avoids pdf-parse's top-level test file lookup in some bundlers
  const pdfParseModule = await import("pdf-parse");
  const pdfParse = pdfParseModule.default;

  const pages: string[] = [];
  await pdfParse(buffer, {
    pagerender: async (pageData: { getTextContent: () => Promise<{ items: Array<{ str?: string }> }> }) => {
      const content = await pageData.getTextContent();
      const pageText = content.items
        .map((item) => item.str ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      pages.push(pageText);
      return pageText;
    },
  });

  const chunks: Chunk[] = [];
  let totalChars = 0;
  for (let i = 0; i < pages.length; i++) {
    const text = pages[i];
    if (!text) continue;
    totalChars += text.length;
    if (totalChars > maxChars) {
      throw new Error("Extracted text exceeds maximum character limit.");
    }
    chunks.push({
      idx: chunks.length,
      label: `Page ${i + 1}`,
      text,
    });
  }

  return chunks;
}

export async function parseDocumentToChunks(
  buffer: Buffer,
  ext: AllowedExtension,
  options: ParseOptions = {}
): Promise<Chunk[]> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxChars = options.maxExtractedChars ?? MAX_EXTRACTED_CHARS;

  const task = async (): Promise<Chunk[]> => {
    switch (ext) {
      case ".pptx":
        return parsePptx(buffer, maxChars);
      case ".docx":
        return parseDocx(buffer, maxChars);
      case ".pdf":
        return parsePdf(buffer, maxChars);
    }
  };

  const chunks = await withTimeout(task(), timeoutMs, `Parse ${ext}`);
  if (chunks.length === 0) {
    throw new Error("No readable text could be extracted from this document.");
  }
  return chunks;
}
