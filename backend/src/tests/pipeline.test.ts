import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { generateDigest } from "../pipeline/generate.js";
import { groundDigest } from "../pipeline/ground.js";
import { parseDocumentToChunks } from "../pipeline/parse.js";
import { findPhrase } from "../pipeline/phrase.js";
import { MAX_UPLOAD_BYTES, validateUploadedFile } from "../pipeline/upload.js";
import type { LlmClient } from "../pipeline/validate.js";
import type { Chunk, Digest } from "../schemas.js";

// A one-slide PPTX file built in memory.
function slideXml(text: string) {
  return `<p:sld xmlns:a="a" xmlns:p="p"><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sld>`;
}

describe("Upload checks", () => {
  it("rejects a fake .pdf, an unknown type and a file over 10 MB", () => {
    expect(validateUploadedFile("notes.pdf", Buffer.from("not a pdf")).ok).toBe(false);
    expect(validateUploadedFile("script.exe", Buffer.from("%PDF-1.4")).ok).toBe(false);
    const big = Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0x25);
    big.write("%PDF-", 0, "ascii");
    expect(validateUploadedFile("huge.pdf", big).ok).toBe(false);
  });

  it("accepts a real PPTX and reads one chunk per slide", async () => {
    const zip = new JSZip();
    zip.file("ppt/slides/slide1.xml", slideXml("Glycolysis splits glucose."));
    zip.file("ppt/slides/slide2.xml", slideXml("Mitochondria produce ATP."));
    const buffer = await zip.generateAsync({ type: "nodebuffer" });
    expect(validateUploadedFile("lecture.pptx", buffer).ok).toBe(true);
    const chunks = await parseDocumentToChunks(buffer, ".pptx");
    expect(chunks.map((c) => c.label)).toEqual(["Slide 1", "Slide 2"]);
    expect(chunks[0].text).toContain("Glycolysis");
  });
});

describe("Grounding", () => {
  const chunks: Chunk[] = [{ idx: 0, label: "Slide 1", text: "La Glycolyse produit du pyruvate dans le cytosol." }];
  const translation = { term: "x", text: "x" };
  const digest: Digest = {
    title: "Metabolism",
    docLanguage: "fr",
    overview: "Overview.",
    keyTakeaways: ["One"],
    terms: [
      { term: "glycolyse", simple: "Breaks sugar", fr: translation, ary: translation, sourceIdx: 0 },
      { term: "Quantum entanglement", simple: "Made up", fr: translation, ary: translation, sourceIdx: 0 },
    ],
    concepts: [
      { name: "Glycolyse", definition: "d", sourceIdx: 0 },
      { name: "Photosynthesis", definition: "made up", sourceIdx: 0 },
    ],
    links: [{ from: "Glycolyse", to: "Photosynthesis" }],
    cards: [
      { concept: "Glycolyse", heading: "Where", bullets: ["b"], question: "Where?", answer: "Dans le cytosol", sourceIdx: 0 },
      { heading: "Invented", bullets: ["b"], question: "?", answer: "Black holes evaporate", sourceIdx: 0 },
    ],
  };

  it("keeps grounded items with the exact phrase and drops made-up ones", () => {
    const { digest: out, groundingPct } = groundDigest(digest, chunks);
    expect(out.terms.map((t) => t.phrase)).toEqual(["Glycolyse"]);
    expect(out.concepts.map((c) => c.name)).toEqual(["Glycolyse"]);
    expect(out.cards.map((c) => c.phrase)).toEqual(["dans le cytosol"]);
    expect(groundingPct).toBe(50);
  });

  it("drops a link when one of its concepts was dropped", () => {
    expect(groundDigest(digest, chunks).digest.links).toEqual([]);
  });

  it("returns the phrase exactly as written in the slide", () => {
    expect(findPhrase("the ATP is made", "Most ATP is made there.")?.phrase).toBe("ATP is made");
  });
});

describe("Generation", () => {
  const chunks: Chunk[] = [{ idx: 0, label: "Slide 1", text: "ATP is cellular energy." }];
  const valid = JSON.stringify({
    title: "Energy",
    overview: "ATP powers the cell.",
    keyTakeaways: ["ATP is energy"],
    terms: [],
    concepts: [{ name: "ATP", definition: "Energy", sourceIdx: 0 }],
    cards: [{ heading: "ATP", bullets: ["Energy"], question: "What is ATP?", answer: "Energy", sourceIdx: 0 }],
  });

  // A fake model that answers from a list, one answer per call.
  function fakeClient(answers: Array<string | Error>): LlmClient & { calls: number } {
    const client = {
      calls: 0,
      // Returns the next answer from the list, or throws it if it is an error.
      async generateJson() {
        const answer = answers[Math.min(client.calls++, answers.length - 1)];
        if (answer instanceof Error) throw answer;
        return answer;
      },
    };
    return client;
  }

  it("asks once more when the first answer does not match the schema", async () => {
    const client = fakeClient(['{"title": "Broken"}', valid]);
    const digest = await generateDigest(chunks, client);
    expect(client.calls).toBe(2);
    expect(digest.title).toBe("Energy");
  });

  it("waits and retries when the model is rate limited", async () => {
    const client = fakeClient([new Error("429 Too Many Requests"), valid]);
    expect((await generateDigest(chunks, client)).title).toBe("Energy");
  });

  it("fails honestly when the model keeps failing", async () => {
    const client = fakeClient([new Error("503 Service Unavailable")]);
    await expect(generateDigest(chunks, client)).rejects.toThrow(/503/);
  });
});
