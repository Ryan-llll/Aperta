import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GeminiDigestGenerator } from "../src/pipeline/digest.js";
import { groundDigest } from "../src/pipeline/ground.js";
import { parseDocumentToChunks } from "../src/pipeline/parse.js";
import { validateUploadedFile } from "../src/pipeline/upload.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.join(__dirname, "samples");
const pricesPath = path.join(__dirname, "prices.json");
const evalDocPath = path.resolve(__dirname, "../../docs/EVAL.md");

async function main() {
  if (!fs.existsSync(samplesDir)) {
    console.log("No eval/samples/ directory found. Add open-licensed PDF/DOCX/PPTX files to run eval.");
    return;
  }

  const files = fs.readdirSync(samplesDir).filter((f) => /\.(pdf|docx|pptx)$/i.test(f));
  if (files.length === 0) {
    console.log("No sample files in eval/samples/.");
    return;
  }

  const prices = JSON.parse(fs.readFileSync(pricesPath, "utf8")) as Record<
    string,
    { inputPer1M: number; outputPer1M: number }
  >;
  const generator = new GeminiDigestGenerator();

  const rows: string[] = [
    "# Claro v2 Evaluation Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "| File | Chunks | Terms | Grounding % | Parse ms | Gen ms | Tokens (in/out) | Retries | Est. Cost (USD) |",
    "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const file of files) {
    const buf = fs.readFileSync(path.join(samplesDir, file));
    const valid = validateUploadedFile(file, buf);
    if (!valid.ok) {
      console.warn(`Skipping ${file}: ${valid.error}`);
      continue;
    }

    const t0 = Date.now();
    const chunks = await parseDocumentToChunks(buf, valid.ext);
    const parseMs = Date.now() - t0;

    const t1 = Date.now();
    const { digest: rawDigest, metrics } = await generator.generate(chunks, ["fr", "ary"]);
    const genMs = Date.now() - t1;

    const { digest, groundingPct } = groundDigest(rawDigest, chunks);
    const price = prices[metrics.modelUsed] ?? { inputPer1M: 0.15, outputPer1M: 0.6 };
    const cost =
      (metrics.tokensIn / 1_000_000) * price.inputPer1M +
      (metrics.tokensOut / 1_000_000) * price.outputPer1M;

    rows.push(
      `| ${file} | ${chunks.length} | ${digest.glossary.length} | ${groundingPct}% | ${parseMs} | ${genMs} | ${metrics.tokensIn}/${metrics.tokensOut} | ${metrics.schemaRetries} | $${cost.toFixed(5)} |`
    );
  }

  fs.writeFileSync(evalDocPath, rows.join("\n") + "\n", "utf8");
  console.log(`Wrote evaluation results to ${evalDocPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
