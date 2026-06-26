import { Router } from "express";
import type { ServerConfig } from "../config.js";
import { FPVInputsForm } from "../forms/FPVInputsForm.js";
import { runSimulation } from "../services/physics/runSimulation.js";
import { renderData, renderErrors } from "../lib/response.js";
import { isOk } from "../lib/result.js";

export function simulationRouter(config: ServerConfig): Router {
  const router = Router();
  router.post("/api/simulation", (req, res) => {
    const parsed = FPVInputsForm.parse(req.body);
    if (!isOk(parsed)) {
      renderErrors(res, parsed.error);
      return;
    }
    const result = runSimulation.call(parsed.value, config);
    if (isOk(result)) {
      renderData(res, result.value);
    } else {
      renderErrors(res, result.error);
    }
  });
  return router;
}
