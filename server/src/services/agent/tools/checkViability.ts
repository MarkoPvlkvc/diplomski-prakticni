import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import {
  FPVInputsSchema,
  ModelNameSchema,
  type FPVInputs,
  type Prediction,
  type ModelName,
} from "@shared/schemas";
import type { ModelRegistry } from "../../ml/registry.js";
import { predict as defaultPredict } from "../../ml/predict.js";
import { type Result, isErr } from "../../../lib/result.js";
import type { ServiceError } from "../../../errors.js";
import type { Tool } from "./index.js";

export type PredictFn = (
  name: ModelName,
  inputs: FPVInputs,
  registry: ModelRegistry,
) => Promise<Result<Prediction, ServiceError>>;

// check_viability extends FPVInputs with an optional activeModel selector.
// Type.Object with spread gives a flat `properties` map (needed by the agent
// schema inspector); Type.Intersect would bury activeModel inside `allOf`.
const CheckViabilityParamsSchema = Type.Object({
  ...FPVInputsSchema.properties,
  activeModel: Type.Optional(ModelNameSchema),
});
type CheckViabilityParams = Static<typeof CheckViabilityParamsSchema>;

export function createCheckViabilityTool(deps: {
  registry: ModelRegistry;
  predictFn?: PredictFn;
}): Tool<CheckViabilityParams, Prediction | { error: string; message: string }> {
  const fn = deps.predictFn ?? defaultPredict.call;
  return {
    name: "check_viability",
    description:
      "Run the trained ML classifier on a 30-parameter FPV configuration. Returns { label: 0|1, probability, activeModel, ms }. Defaults to XGBoost; pass activeModel: 'lr' | 'rf' | 'xgb' to switch. Use when you want a quick viability prediction or to compare models.",
    paramsSchema: JSON.parse(JSON.stringify(CheckViabilityParamsSchema)),
    async execute(params) {
      if (!Value.Check(CheckViabilityParamsSchema, params)) {
        const first = [...Value.Errors(CheckViabilityParamsSchema, params)][0];
        return {
          error: "validation_failed",
          message: first ? `${first.path}: ${first.message}` : "params invalid",
        };
      }
      const { activeModel: am, ...inputs } = params;
      const modelName: ModelName = am ?? "xgb";
      const res = await fn(modelName, inputs as FPVInputs, deps.registry);
      if (isErr(res)) {
        return { error: res.error.code, message: res.error.message };
      }
      return res.value;
    },
  };
}
