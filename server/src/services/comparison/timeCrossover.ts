/**
 * Time-crossover microbenchmark.
 *
 * Sweeps N geometrically across [1, 10, 100, ..., maxN] (capped to <=10 points),
 * times N sequential C-engine calls (formula side) and one batched ONNX call
 * (ML side) for the active model. Returns per-point cumulative times and the
 * first N at which ML becomes cheaper than formula, or null.
 *
 * Uses a fixed deterministic BASELINE_INPUT (form-fields.ts defaults, salt
 * disabled) to keep the microbenchmark reproducible across reruns.
 */
import { performance } from "node:perf_hooks";

import type {
  FPVInputs,
  ModelName,
  TimeCrossoverPoint,
  TimeCrossoverRequest,
  TimeCrossoverResponse,
} from "@shared/schemas";
import type { ServerConfig } from "../../config.js";
import { ServiceError } from "../../errors.js";
import { ok, err, isErr, type Result } from "../../lib/result.js";
import { runSimulation } from "../physics/runSimulation.js";
import { predict } from "../ml/predict.js";
import type { ModelRegistry } from "../ml/registry.js";

export const BASELINE_INPUT: FPVInputs = {
  tech_index: 0,
  constr_index: 0,
  iam_model: 1,
  irr_mode: 1,
  salt_enabled: 0,
  A_m2: 1.7,
  tilt_deg: 10,
  aoi_front_deg: 20,
  h_gap_m: 0.3,
  L_panel_m: 1.7,
  wind_dir_deg: 45,
  G_Wm2: 800,
  Tair_C: 25,
  Tsky_C: 10,
  Tsea_C: 20,
  rho_sea: 0.06,
  v_ref_ms: 3,
  h_ref_m: 10,
  wind_exp: 0.14,
  alpha_air0_Wm2K: 8,
  k_wind_Wm2K_per_ms: 3,
  alpha_sea_base_Wm2K: 200,
  wave_height_m: 0.5,
  time_years: 0,
  degradation_floor: 0.8,
  salt_thickness_mm: 0,
  lambda_salt_WmK: 0.6,
  k_salt_opt_1pm: 500,
  G_poa_front_Wm2: 800,
  G_poa_back_Wm2: 0,
};

const MAX_POINTS = 10;

function geometricSeries(maxN: number, maxPoints = MAX_POINTS): number[] {
  const series: number[] = [1];
  let n = 10;
  while (n <= maxN && series.length < maxPoints) {
    series.push(n);
    n *= 10;
  }
  if (series[series.length - 1] !== maxN) series.push(maxN);
  // De-dupe (in case maxN == 1 or matches a power of 10) and clamp to <= maxN.
  return Array.from(new Set(series))
    .filter((v) => v <= maxN)
    .sort((a, b) => a - b);
}

export interface TimeCrossoverDeps {
  runFormulaOnce: () => Result<unknown, ServiceError> | void;
  runMlBatch: (model: ModelName, n: number) => Promise<number>;
}

export interface RealDepsOptions {
  config: Pick<ServerConfig, "libfpvCorePath">;
  modelRegistry: ModelRegistry;
}

export function createTimeCrossoverDeps(opts: RealDepsOptions): TimeCrossoverDeps {
  return {
    runFormulaOnce: () => runSimulation.call(BASELINE_INPUT, opts.config),
    runMlBatch: async (model, n) => {
      const inputs = Array.from({ length: n }, () => BASELINE_INPUT);
      const t0 = performance.now();
      const res = await predict.callBatch(model, inputs, opts.modelRegistry);
      const elapsed = performance.now() - t0;
      if (isErr(res)) throw res.error;
      return elapsed;
    },
  };
}

export async function runTimeCrossover(
  req: TimeCrossoverRequest,
  deps: TimeCrossoverDeps,
): Promise<Result<TimeCrossoverResponse, ServiceError>> {
  const series = geometricSeries(req.maxN);
  const points: TimeCrossoverPoint[] = [];
  let formulaCumMs = 0;
  let mlCumMs = 0;
  let crossoverN: number | null = null;

  for (const N of series) {
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      const r = deps.runFormulaOnce();
      if (r && isErr(r)) return err(r.error);
    }
    const formulaMs = performance.now() - t0;

    let mlMs: number;
    try {
      mlMs = await deps.runMlBatch(req.activeModel, N);
    } catch (e) {
      if (e instanceof ServiceError) return err(e);
      throw e;
    }

    formulaCumMs += formulaMs;
    mlCumMs += mlMs;
    if (crossoverN === null && mlCumMs < formulaCumMs) crossoverN = N;

    points.push({ N, formulaMs, mlMs, formulaCumMs, mlCumMs });
  }

  return ok({ points, crossoverN });
}
