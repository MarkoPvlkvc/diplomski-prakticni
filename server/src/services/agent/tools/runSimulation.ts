import { Value } from "@sinclair/typebox/value";
import { FPVInputsSchema, type FPVInputs, type SimulationResult } from "@shared/schemas";
import type { ServerConfig } from "../../../config.js";
import { type Result, isErr } from "../../../lib/result.js";
import { runSimulation as defaultRunSimulation } from "../../physics/runSimulation.js";
import type { ServiceError } from "../../../errors.js";
import type { Tool } from "./index.js";

export type RunSimulationFn = (
  inputs: FPVInputs,
  config: Pick<ServerConfig, "libfpvCorePath">,
) => Result<SimulationResult, ServiceError>;

export function createRunSimulationTool(deps: {
  config: Pick<ServerConfig, "libfpvCorePath">;
  runSimulationFn?: RunSimulationFn;
}): Tool<FPVInputs, SimulationResult | { error: string; message: string }> {
  const fn = deps.runSimulationFn ?? defaultRunSimulation.call;
  return {
    name: "run_simulation",
    description:
      "Run the deterministic C physics engine on a 30-parameter FPV configuration. Returns Pel_W (electrical output, watts), Tcell_C (cell temperature, °C), residual_W (energy balance residual), eta_ref_degraded (degraded efficiency), viable (boolean), and ms (runtime). Use when you need the ground-truth physics result.",
    paramsSchema: JSON.parse(JSON.stringify(FPVInputsSchema)),
    async execute(params) {
      if (!Value.Check(FPVInputsSchema, params)) {
        const first = [...Value.Errors(FPVInputsSchema, params)][0];
        return {
          error: "validation_failed",
          message: first
            ? `${first.path}: ${first.message}`
            : "params did not match FPVInputs schema",
        };
      }
      const res = fn(params, deps.config);
      if (isErr(res)) {
        return { error: res.error.code, message: res.error.message };
      }
      return res.value;
    },
  };
}
