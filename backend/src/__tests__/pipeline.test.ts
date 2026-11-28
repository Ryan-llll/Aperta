import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { GeminiDigestGenerator, type LlmClient } from "../pipeline/digest.js";
import { groundDigest } from "../pipeline/ground.js";
import { parseDocumentToChunks } from "../pipeline/parse.js";
import { MAX_UPLOAD_BYTES, validateUploadedFile } from "../pipeline/upload.js";
import type { Chunk, Digest } from "../schemas.js";

describe("Upload validation (extension + magic bytes + size)", () => {
  it("rejects a fake .pdf whose bytes do not start with %PDF-", () => {
    const res = validateUploadedFile("notes.pdf", Buffer.from("not a pdf"));
    expect(res.ok).toBe(false);
  });

  it("rejects an unsupported extension", () => {
    const res = validateUploadedFile("script.exe", Buffer.from("%PDF-1.4"));
    expect(res.ok).toBe(false);
  });

  it("rejects files over 10 MB", () => {
    const big = Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0x25);
    big.write("%PDF-", 0, "ascii");
    const res = validateUploadedFile("huge.pdf", big);
    expect(res.ok).toBe(false);
  });

  it("accepts a valid PPTX zip buffer and parses slides per chunk", async () => {
    const zip = new JSZip();
    zip.file(
      "ppt/slides/slide1.xml",
      `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Glycolysis splits glucose into pyruvate.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`
    );
    zip.file(
      "ppt/slides/slide2.xml",
      `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Mitochondria produce ATP.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`
    );
    const buffer = await zip.generateAsync({ type: "nodebuffer" });
    const valid = validateUploadedFile("lecture.pptx", buffer);
    expect(valid.ok).toBe(true);

    const chunks = await parseDocumentToChunks(buffer, ".pptx");
    expect(chunks).toHaveLength(2);
    expect(chunks[0].label).toBe("Slide 1");
    expect(chunks[0].text).toContain("Glycolysis");
    expect(chunks[1].label).toBe("Slide 2");
  });
});

describe("Grounding check", () => {
  const chunks: Chunk[] = [
    { idx: 0, label: "Slide 1", text: "La Glycolyse produit du pyruvate dans le cytosol." },
  ];

  it("keeps grounded terms (accent/case normalized) and drops hallucinated terms", () => {
    const digest: Digest = {
      title: "Metabolism",
      docLanguage: "fr",
      overview: "Overview text.",
      keyTakeaways: ["Takeaway 1"],
      glossary: [
        {
          term: "glycolyse",
          simpleExplanation: "Breaks down sugar",
          translations: [],
          sourceIdx: [0],
        },
        {
          term: "Quantum Entanglement",
          simpleExplanation: "Hallucinated term",
          translations: [],
          sourceIdx: [0],
        },
      ],
      cards: [
        {
          heading: "Glycolysis",
          bullets: ["Occurs in cytosol"],
          question: "Where?",
          answer: "Cytosol",
          sourceIdx: [0],
        },
      ],
    };

    const result = groundDigest(digest, chunks);
    expect(result.groundingPct).toBe(50);
    expect(result.droppedTerms).toBe(1);
    expect(result.digest.glossary).toHaveLength(1);
    expect(result.digest.glossary[0].term).toBe("glycolyse");
  });
});

describe("GeminiDigestGenerator resilience", () => {
  const chunks: Chunk[] = [
    { idx: 0, label: "Slide 1", text: "ATP is cellular energy." },
  ];

  const validDigestJson = JSON.stringify({
    title: "Cellular Energy",
    docLanguage: "en",
    overview: "ATP powers the cell.",
    keyTakeaways: ["ATP is energy"],
    glossary: [
      {
        term: "ATP",
        simpleExplanation: "Energy molecule",
        translations: [],
        sourceIdx: [0],
      },
    ],
    cards: [
      {
        heading: "ATP",
        bullets: ["Energy currency"],
        question: "What is ATP?",
        answer: "Energy molecule",
        sourceIdx: [0],
      },
    ],
  });

  it("performs one schema repair retry when first JSON is invalid", async () => {
    let calls = 0;
    const mockClient: LlmClient = {
      async generateJson() {
        calls++;
        if (calls === 1) {
          return { text: '{"title": "Broken"}', tokensIn: 10, tokensOut: 5 };
        }
        return { text: validDigestJson, tokensIn: 20, tokensOut: 30 };
      },
    };

    const gen = new GeminiDigestGenerator(mockClient, "primary", "fallback");
    const res = await gen.generate(chunks, ["fr"]);
    expect(res.metrics.schemaRetries).toBe(1);
    expect(res.digest.title).toBe("Cellular Energy");
  });

  it("retries on 429 and falls back to fallback model", async () => {
    const modelsTried: string[] = [];
    const mockClient: LlmClient = {
      async generateJson(model) {
        modelsTried.push(model);
        if (model === "primary") {
          throw new Error("429 Too Many Requests");
        }
        return { text: validDigestJson, tokensIn: 15, tokensOut: 25 };
      },
    };

    const gen = new GeminiDigestGenerator(mockClient, "primary", "fallback");
    const res = await gen.generate(chunks, []);
    expect(res.metrics.modelUsed).toBe("fallback");
    expect(modelsTried.includes("primary")).toBe(true);
    expect(modelsTried.includes("fallback")).toBe(true);
  });

  it("throws honestly when both primary and fallback models fail", async () => {
    const mockClient: LlmClient = {
      async generateJson() {
        throw new Error("503 Service Unavailable");
      },
    };

    const gen = new GeminiDigestGenerator(mockClient, "primary", "fallback");
    await expect(gen.generate(chunks, [])).rejects.toThrow(/503/);
  });
});
