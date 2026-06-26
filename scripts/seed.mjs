#!/usr/bin/env node
// Run the full FPV training pipeline: dataset -> train -> plots -> SHAP -> deep_analysis.
// The server always runs deep_analysis; seed does too, except under --tiny where single-value
// hyperparameter grids make the heatmaps degenerate (and RF would KeyError on missing keys).
//
// Usage:
//   pnpm seed                          # defaults: n=10000, seed=42, cv=5, models=lr,rf,xgb
//   pnpm seed --n 100000               # bigger dataset
//   pnpm seed --n 50000 --seed 7 --cv 3
//   pnpm seed --models lr,xgb --tiny   # subset of models, fast training mode

import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pythonCwd = resolve(repoRoot, "python");

const { values } = parseArgs({
  options: {
    n: { type: "string", default: "10000" },
    seed: { type: "string", default: "42" },
    chunk: { type: "string", default: "1000" },
    cv: { type: "string", default: "5" },
    "random-state": { type: "string", default: "42" },
    models: { type: "string", default: "lr,rf,xgb" },
    tiny: { type: "boolean", default: false },
    "data-out": { type: "string", default: resolve(repoRoot, "data/fpv_dataset.csv") },
    "models-dir": { type: "string", default: resolve(repoRoot, "models") },
    "figures-dir": { type: "string", default: resolve(repoRoot, "figures") },
  },
  strict: true,
});

const datasetPath = resolve(values["data-out"]);
const modelsDir = resolve(values["models-dir"]);
const figuresDir = resolve(values["figures-dir"]);
const metricsJson = resolve(modelsDir, "metrics.json");

mkdirSync(dirname(datasetPath), { recursive: true });
mkdirSync(modelsDir, { recursive: true });
mkdirSync(figuresDir, { recursive: true });

function run(label, argv) {
  console.log(`\n== ${label} ==`);
  console.log(`  uv ${argv.join(" ")}`);
  const res = spawnSync("uv", argv, { cwd: pythonCwd, stdio: "inherit" });
  if (res.status !== 0) {
    console.error(`\n[ERR] ${label} exited with code ${res.status ?? "?"}`);
    process.exit(res.status ?? 1);
  }
}

const totalStages = values.tiny ? 4 : 5;

run(`1/${totalStages}  generate_dataset`, [
  "run", "python", "-m", "fpv_ml.generate_dataset",
  "--n", values.n,
  "--seed", values.seed,
  "--chunk", values.chunk,
  "--out", datasetPath,
]);

const trainArgs = [
  "run", "python", "-m", "fpv_ml.train",
  "--in", datasetPath,
  "--out", modelsDir,
  "--models", values.models,
  "--cv", values.cv,
  "--random-state", values["random-state"],
];
if (values.tiny) trainArgs.push("--tiny");
run(`2/${totalStages}  train`, trainArgs);

run(`3/${totalStages}  plot_metrics`, [
  "run", "python", "-m", "fpv_ml.plot_metrics",
  "--in", datasetPath,
  "--models-dir", modelsDir,
  "--metrics-json", metricsJson,
  "--out", figuresDir,
]);

run(`4/${totalStages}  shap_analysis`, [
  "run", "python", "-m", "fpv_ml.shap_analysis",
  "--in", datasetPath,
  "--models-dir", modelsDir,
  "--out", figuresDir,
]);

if (values.tiny) {
  console.log("\n  (skipping deep_analysis: --tiny uses single-value grids, which make heatmaps degenerate)");
} else {
  run(`5/${totalStages}  deep_analysis`, [
    "run", "python", "-m", "fpv_ml.deep_analysis.run_all",
    "--models-dir", modelsDir,
    "--dataset", datasetPath,
    "--figures-dir", figuresDir,
  ]);
}

console.log(`\n[OK] seed complete`);
console.log(`  dataset:  ${datasetPath}`);
console.log(`  models:   ${modelsDir}`);
console.log(`  metrics:  ${metricsJson}`);
console.log(`  figures:  ${figuresDir}`);
