import { Router } from "express";
import { Value } from "@sinclair/typebox/value";
import { ModelNameSchema } from "@shared/schemas";
import { FPVInputsForm } from "../forms/FPVInputsForm.js";
import { predict } from "../services/ml/predict.js";
import type { ModelRegistry } from "../services/ml/registry.js";
import { renderData, renderErrors } from "../lib/response.js";
import { ServiceError } from "../errors.js";
import { isOk } from "../lib/result.js";

export function predictionRouter(
  registry: ModelRegistry,
): Router {
  const router = Router();
  router.post("/api/prediction", async (req, res) => {
    const body = (req.body ?? {}) as { model?: unknown; inputs?: unknown };

    if (!Value.Check(ModelNameSchema, body.model)) {
      renderErrors(res, new ServiceError({
        code: "validation_failed",
        message: "model must be one of 'lr', 'rf', 'xgb'",
        field: "model",
      }));
      return;
    }

    const parsedInputs = FPVInputsForm.parse(body.inputs);
    if (!isOk(parsedInputs)) {
      renderErrors(res, parsedInputs.error);
      return;
    }

    const result = await predict.call(body.model, parsedInputs.value, registry);
    if (isOk(result)) {
      renderData(res, result.value);
    } else {
      renderErrors(res, result.error);
    }
  });
  return router;
}
