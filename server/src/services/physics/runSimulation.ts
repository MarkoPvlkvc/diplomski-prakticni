import { performance } from "node:perf_hooks";
import type { FPVInputs, FPVOutputs, SimulationResult } from "@shared/schemas";
import type { ServerConfig } from "../../config.js";
import { ServiceError } from "../../errors.js";
import { ok, err, type Result } from "../../lib/result.js";
import { loadFpvCore } from "./ffi.js";

// SYNC with python/fpv_ml/config.py VIABILITY_CRITERIA; update both together.
const VIABILITY = {
  pelMinW: 50.0,
  tcellMinC: -10.0,
  tcellMaxC: 85.0,
  residualMaxW: 1.0,
  etaMin: 0.10,
} as const;

function isViable(out: FPVOutputs): boolean {
  return (
    out.Pel_W > VIABILITY.pelMinW
    && out.Tcell_C > VIABILITY.tcellMinC
    && out.Tcell_C < VIABILITY.tcellMaxC
    && Math.abs(out.residual_W) < VIABILITY.residualMaxW
    && out.eta_ref_degraded > VIABILITY.etaMin
  );
}

function call(
  inputs: FPVInputs,
  config: Pick<ServerConfig, "libfpvCorePath">,
): Result<SimulationResult, ServiceError> {
  try {
    const lib = loadFpvCore(config.libfpvCorePath);
    const start = performance.now();
    const out = lib.fpvCompute(inputs);
    const ms = performance.now() - start;
    return ok({ ...out, viable: isViable(out), ms });
  } catch (e) {
    if (e instanceof ServiceError) return err(e);
    return err(new ServiceError({
      code: "physics_engine_error",
      message: e instanceof Error ? e.message : String(e),
      cause: e,
    }));
  }
}

export const runSimulation = { call };
