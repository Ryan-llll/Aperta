import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const srcPath = path.join(root, "backend", "src", "schemas.ts");
const destPath = path.join(root, "frontend", "src", "schemas.ts");

const HEADER = "// GENERATED FROM backend/src/schemas.ts — DO NOT EDIT DIRECTLY.\n// Run `node scripts/sync-schemas.mjs` to update.\n\n";
const expected = HEADER + fs.readFileSync(srcPath, "utf8");

if (process.argv.includes("--check")) {
  if (!fs.existsSync(destPath)) {
    console.error("Missing frontend/src/schemas.ts. Run node scripts/sync-schemas.mjs");
    process.exit(1);
  }
  const actual = fs.readFileSync(destPath, "utf8");
  if (actual !== expected) {
    console.error("frontend/src/schemas.ts is out of sync with backend/src/schemas.ts!");
    process.exit(1);
  }
  console.log("schemas.ts is in sync.");
} else {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, expected, "utf8");
  console.log("Synced backend/src/schemas.ts -> frontend/src/schemas.ts");
}
