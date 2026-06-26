import { performance } from "node:perf_hooks";
import type { FPVInputs, ModelName, BatchComparisonResponse, BatchMismatch, BatchedTimingStats } from "@shared/schemas";
import type { ServerConfig } from "../../config.js";
import { ServiceError } from "../../errors.js";
import { ok, err, isErr, type Result } from "../../lib/result.js";
import { PARAM_RANGES, INT_FEATURES } from "../../lib/paramRanges.js";
import { runSimulation } from "../physics/runSimulation.js";
import { predict } from "../ml/predict.js";
import type { ModelRegistry } from "../ml/registry.js";

// mulberry32: small, fast, good enough for reproducible random sampling.
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// For integer features: floor((hi - lo + 1) * unit) + lo maps [0,1) -> {lo,...,hi}
// uniformly (same semantics as numpy rng.integers(lo, hi+1)).
// irr_mode, G_poa_front_Wm2, G_poa_back_Wm2 are not in PARAM_RANGES; set fixed values.
function sampleInputs(rng: () => number): FPVInputs {
  const result: Partial<FPVInputs> = {};
  for (const [key, [lo, hi]] of Object.entries(PARAM_RANGES)) {
    const unit = rng();
    if (INT_FEATURES.has(key)) {
      const v = Math.floor((hi - lo + 1) * unit) + lo;
      (result as Record<string, number>)[key] = Math.min(v, hi);
    } else {
      (result as Record<string, number>)[key] = lo + unit * (hi - lo);
    }
  }
  // Fixed fields not in PARAM_RANGES
  result.irr_mode = 1;
  result.G_poa_front_Wm2 = 0.0;
  result.G_poa_back_Wm2 = 0.0;
  return result as FPVInputs;
}

function quantile(sorted: number[], p: number): number {
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo);
}

function computeStats(timings: number[]) {
  const sorted = [...timings].sort((a, b) => a - b);
  const total = sorted.reduce((s, x) => s + x, 0);
  return {
    count: sorted.length,
    totalMs: total,
    avgMs: total / sorted.length,
    minMs: sorted[0]!,
    maxMs: sorted[sorted.length - 1]!,
    p50Ms: quantile(sorted, 0.5),
    p95Ms: quantile(sorted, 0.95),
    p99Ms: quantile(sorted, 0.99),
  };
}

export interface BatchServiceDeps {
  config: Pick<ServerConfig, "libfpvCorePath">;
  modelRegistry: ModelRegistry;
}

export interface BatchComparisonParams {
  mode: "same" | "random";
  n: number;
  model: ModelName;
  inputs?: FPVInputs;   // required when mode === "same"
  seed?: number;        // used when mode === "random"
}

export async function runBatchComparison(
  params: BatchComparisonParams,
  deps: BatchServiceDeps,
): Promise<Result<BatchComparisonResponse, ServiceError>> {
  const { mode, n, model, seed = 42 } = params;
  const rng = mulberry32(seed);

  const inputsList: FPVInputs[] = mode === "same"
    ? Array.from({ length: n }, () => params.inputs!)
    : Array.from({ length: n }, () => sampleInputs(rng));

  // Formula: loop N times (C engine has no batch primitive).
  const formulaTimings: number[] = [];
  const formulaLabels: (0 | 1)[] = [];
  for (let i = 0; i < n; i++) {
    const t0sim = performance.now();
    const simResult = runSimulation.call(inputsList[i]!, deps.config);
    const simMs = performance.now() - t0sim;
    if (isErr(simResult)) return err(simResult.error);
    formulaTimings.push(simMs);
    formulaLabels.push(simResult.value.viable ? 1 : 0);
  }

  const batchRes = await predict.callBatch(model, inputsList, deps.modelRegistry);
  if (isErr(batchRes)) return err(batchRes.error);
  const { labels: mlLabels, probabilities: mlProbs, totalMs: mlTotalMs } = batchRes.value;

  const mismatches: BatchMismatch[] = [];
  let matchCount = 0;
  for (let i = 0; i < n; i++) {
    const formulaLabel = formulaLabels[i]!;
    const mlLabel = mlLabels[i]!;
    if (formulaLabel === mlLabel) {
      matchCount++;
    } else if (mismatches.length < 10) {
      mismatches.push({
        idx: i,
        formulaLabel,
        mlLabel,
        mlProbability: mlProbs[i]!,
      });
    }
  }

  const formula = computeStats(formulaTimings);
  const ml: BatchedTimingStats = {
    count: n,
    totalMs: mlTotalMs,
    avgMs: mlTotalMs / n,
    throughputPerSec: (n * 1000) / Math.max(mlTotalMs, 1e-9),
  };
  const speedup = formula.avgMs / Math.max(ml.avgMs, 1e-9);

  return ok({
    mode,
    n,
    formula,
    ml,
    speedup,
    agreement: {
      matchCount,
      matchRate: matchCount / n,
      mismatches,
    },
  });
}
