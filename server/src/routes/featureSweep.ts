import { Router } from "express";
import type { ServerConfig } from "../config.js";
import { FeatureSweepForm } from "../forms/FeatureSweepForm.js";
import {
  featureSweep,
  createFeatureSweepDeps,
  type FeatureSweepDeps,
} from "../services/comparison/featureSweep.js";
import type { ModelRegistry } from "../services/ml/registry.js";
import { renderData, renderErrors } from "../lib/response.js";
import { isOk } from "../lib/result.js";

export function featureSweepRouter(
  config: Pick<ServerConfig, "libfpvCorePath">,
  modelRegistry: ModelRegistry,
  overrideDeps?: FeatureSweepDeps,
): Router {
  const router = Router();
  const deps = overrideDeps ?? createFeatureSweepDeps({ config, modelRegistry });

  router.post("/api/feature-sweep", async (req, res) => {
    const parsed = FeatureSweepForm.parse(req.body);
    if (!isOk(parsed)) {
      renderErrors(res, parsed.error);
      return;
    }
    const result = await featureSweep(parsed.value, deps);
    if (isOk(result)) {
      renderData(res, result.value);
    } else {
      renderErrors(res, result.error);
    }
  });

  return router;
}
