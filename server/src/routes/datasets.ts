import { Router } from "express";
import { isOk } from "../lib/result.js";
import { renderData, renderErrors } from "../lib/response.js";
import type { ListDatasetsService } from "../services/datasets/list.js";

export function datasetsRouter(service: ListDatasetsService): Router {
  const router = Router();
  router.get("/api/datasets", async (_req, res) => {
    const r = await service.call();
    if (isOk(r)) {
      renderData(res, r.value);
    } else {
      renderErrors(res, r.error);
    }
  });
  return router;
}
