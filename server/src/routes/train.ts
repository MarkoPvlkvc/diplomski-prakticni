import { Router } from "express";
import { TrainForm } from "../forms/TrainForm.js";
import type { TrainService } from "../services/jobs/train.js";
import { renderErrors } from "../lib/response.js";
import { startSse } from "../lib/sse.js";
import { isOk } from "../lib/result.js";

export function trainRouter(service: TrainService): Router {
  const router = Router();
  router.post("/api/train", async (req, res) => {
    const parsed = TrainForm.parse(req.body);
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
