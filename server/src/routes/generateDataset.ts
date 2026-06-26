import { Router } from "express";
import { GenerateDatasetForm } from "../forms/GenerateDatasetForm.js";
import type { GenerateDatasetService } from "../services/jobs/generateDataset.js";
import { renderErrors } from "../lib/response.js";
import { startSse } from "../lib/sse.js";
import { isOk } from "../lib/result.js";

export function generateDatasetRouter(service: GenerateDatasetService): Router {
  const router = Router();
  router.post("/api/generate-dataset", async (req, res) => {
    const parsed = GenerateDatasetForm.parse(req.body);
    if (!isOk(parsed)) {
      renderErrors(res, parsed.error);
      return;
    }
    const sse = startSse(res);
    await service.call(parsed.value, sse);
    sse.close();
  });
  return router;
}
