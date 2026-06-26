import type {
  FPVInputs,
  FPVOutputs,
  FeatureSweepRequest,
  FeatureSweepResponse,
  FeatureSweepPoint,
  ModelName,
} from "@shared/schemas";
import type { ServerConfig } from "../../config.js";
import { ServiceError } from "../../errors.js";
import { ok, err, isErr, type Result } from "../../lib/result.js";
import { runSimulation } from "../physics/runSimulation.js";
import { predict } from "../ml/predict.js";
import type { ModelRegistry } from "../ml/registry.js";

export interface FeatureSweepDeps {
  /**
   * Run the C engine for one input; return its outputs (with `viable` flag).
   * Throws on engine error; the service's try/catch maps it to physics_engine_error.
   */
  runFormulaOnce: (input: FPVInputs) => FPVOutputs & { viable: boolean };
  /** Run ONNX inference for all inputs at once; return P(viable) per step. */
  runMlBatch: (model: ModelName, inputs: FPVInputs[]) => Promise<number[]>;
  /** Names of all registered / available models to sweep. */
  modelNames: ModelName[];
}

export interface CreateFeatureSweepDepsOptions {
  config: Pick<ServerConfig, "libfpvCorePath">;
  modelRegistry: ModelRegistry;
}

export function createFeatureSweepDeps(
  opts: CreateFeatureSweepDepsOptions,
): FeatureSweepDeps {
  return {
    runFormulaOnce: (input) => {
      const res = runSimulation.call(input, opts.config);
      if (isErr(res)) throw res.error;
      return res.value;
    },
    runMlBatch: async (model, inputs) => {
      const res = await predict.callBatch(model, inputs, opts.modelRegistry);
      if (isErr(res)) throw res.error;
      return res.value.probabilities;
    },
    // Use the three canonical model names. If an ONNX file is missing the route
    // will surface a ServiceError for that model on first access.
    modelNames: ["lr", "rf", "xgb"],
  };
}

export async function featureSweep(
  req: FeatureSweepRequest,
  deps: FeatureSweepDeps,
): Promise<Result<FeatureSweepResponse, ServiceError>> {
  const { baseline, feature, min, max, steps } = req;

  const values: number[] = [];
  for (let i = 0; i < steps; i++) {
    values.push(min + (i * (max - min)) / (steps - 1));
  }

  const inputs: FPVInputs[] = values.map((v) => ({
    ...baseline,
    [feature]: v,
  }));

  const formulaViable: boolean[] = [];
  for (let i = 0; i < steps; i++) {
    let outputs: FPVOutputs & { viable: boolean };
    try {
      outputs = deps.runFormulaOnce(inputs[i]!);
    } catch (e) {
      return err(
        new ServiceError({
          code: "physics_engine_error",
          message: e instanceof Error ? e.message : "C engine threw an exception",
          cause: e,
        }),
      );
    }
    formulaViable.push(outputs.viable);
  }

  const modelProbabilities: Map<ModelName, number[]> = new Map();
  for (const model of deps.modelNames) {
    let probs: number[];
    try {
      probs = await deps.runMlBatch(model, inputs);
    } catch (e) {
      return err(
        new ServiceError({
          code: "inference_failed",
          message:
            e instanceof Error
              ? e.message
              : `ML inference failed for model '${model}'`,
          cause: e,
        }),
      );
    }
    if (probs.length !== steps) {
      return err(
        new ServiceError({
          code: "inference_failed",
          message: `model '${model}' returned ${probs.length} probabilities, expected ${steps}`,
        }),
      );
    }
    for (let i = 0; i < probs.length; i++) {
      const p = probs[i]!;
      if (!Number.isFinite(p) || p < 0 || p > 1) {
        return err(
          new ServiceError({
            code: "inference_failed",
            message: `model '${model}' returned invalid probability ${p} at step ${i}`,
          }),
        );
      }
    }
    modelProbabilities.set(model, probs);
  }

  const points: FeatureSweepPoint[] = values.map((value, i) => {
    const probabilities: Record<string, number> = {};
    for (const [model, probs] of modelProbabilities) {
      probabilities[model] = probs[i]!;
    }
    return { value, formula_viable: formulaViable[i]!, probabilities };
  });

  return ok({ points });
}
