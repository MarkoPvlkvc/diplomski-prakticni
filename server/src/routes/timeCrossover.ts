import { Router } from "express";
import type { ServerConfig } from "../config.js";
import { TimeCrossoverForm } from "../forms/TimeCrossoverForm.js";
import {
  runTimeCrossover,
  createTimeCrossoverDeps,
} from "../services/comparison/timeCrossover.js";
import type { ModelRegistry } from "../services/ml/registry.js";
import { renderData, renderErrors } from "../lib/response.js";
import { isOk } from "../lib/result.js";

export function timeCrossoverRouter(
  config: Pick<ServerConfig, "libfpvCorePath">,
  modelRegistry: ModelRegistry,
): Router {
  const router = Router();
  const deps = createTimeCrossoverDeps({ config, modelRegistry });
  router.post("/api/time-crossover", async (req, res) => {
    const parsed = TimeCrossoverForm.parse(req.body);
    if (!isOk(parsed)) {
      renderErrors(res, parsed.error);
      return;
    }
    const result = await runTimeCrossover(parsed.value, deps);
    if (isOk(result)) {
      renderData(res, result.value);
    } else {
      renderErrors(res, result.error);
    }
  });
  return router;
}
