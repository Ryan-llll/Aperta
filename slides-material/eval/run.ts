// Runs the real pipeline on sample files and writes a results table to slides-material/EVAL.md.
// Usage: cd backend && npm run eval   (needs GEMINI_API_KEY in backend/.env)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateDigest } from "../../backend/src/pipeline/generate.js";
import { groundDigest } from "../../backend/src/pipeline/ground.js";
import { parseDocumentToChunks } from "../../backend/src/pipeline/parse.js";
import { validateUploadedFile } from "../../backend/src/pipeline/upload.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.join(__dirname, "samples");
const evalDocPath = path.resolve(__dirname, "../EVAL.md");

// Parses, generates and grounds one file, and returns one table row.
async function evaluate(file: string): Promise<string | null> {
  const buf = fs.readFileSync(path.join(samplesDir, file));
  const valid = validateUploadedFile(file, buf);
  if (!valid.ok) {
    console.warn(`Skipping ${file}: ${valid.error}`);
    return null;
  }
  const t0 = Date.now();
  const chunks = await parseDocumentToChunks(buf, valid.ext);
  const parseMs = Date.now() - t0;
  const t1 = Date.now();
  const raw = await generateDigest(chunks);
  const genMs = Date.now() - t1;
  const { digest, groundingPct } = groundDigest(raw, chunks);
  return `| ${file} | ${chunks.length} | ${digest.terms.length} | ${digest.concepts.length} | ${digest.links.length} | ${digest.cards.length} | ${groundingPct}% | ${parseMs} | ${genMs} |`;
}

// Evaluates every sample file and writes the report.
async function main() {
  const files = fs.existsSync(samplesDir) ? fs.readdirSync(samplesDir).filter((f) => /\.(pdf|docx|pptx)$/i.test(f)) : [];
  if (files.length === 0) {
    console.log("Add open-licensed PDF/DOCX/PPTX files to slides-material/eval/samples/ first.");
    return;
  }
  const rows = [
    "# Aperta Evaluation Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "| File | Chunks | Terms | Concepts | Links | Cards | Grounding % | Parse ms | Gen ms |",
    "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const file of files) {
    const row = await evaluate(file);
    if (row) rows.push(row);
  }
  fs.writeFileSync(evalDocPath, rows.join("\n") + "\n", "utf8");
  console.log(`Wrote evaluation results to ${evalDocPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
