import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
const targetDir = join(root, "public", "vendor");
const target = join(targetDir, "maplibre-gl-worker.js");

mkdirSync(targetDir, { recursive: true });
const sourceText = readFileSync(source, "utf8").replace(
  /\n\/\/# sourceMappingURL=.*$/u,
  "\n",
);
writeFileSync(target, sourceText);
console.log("Worker de MapLibre listo en public/vendor/maplibre-gl-worker.js");
