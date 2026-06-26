import { Router } from "express";
import type { ServerConfig } from "../config.js";
import { BatchComparisonForm } from "../forms/BatchComparisonForm.js";
import { runBatchComparison } from "../services/comparison/batch.js";
import type { ModelRegistry } from "../services/ml/registry.js";
import { renderData, renderErrors } from "../lib/response.js";
import { isOk } from "../lib/result.js";

export function batchComparisonRouter(
  config: Pick<ServerConfig, "libfpvCorePath">,
  modelRegistry: ModelRegistry,
): Router {
  const router = Router();
  router.post("/api/batch-comparison", async (req, res) => {
    const parsed = BatchComparisonForm.parse(req.body);
    if (!isOk(parsed)) {
      renderErrors(res, parsed.error);
      return;
    }

    const result = await runBatchComparison(parsed.value, { config, modelRegistry });
    if (isOk(result)) {
      renderData(res, result.value);
    } else {
      renderErrors(res, result.error);
    }
  });
  return router;
}
