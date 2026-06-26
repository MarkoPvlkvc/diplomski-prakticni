import path from "node:path";
import fs from "node:fs/promises";
import { Router } from "express";
import { Value } from "@sinclair/typebox/value";
import { MetricsSchema } from "@shared/schemas";
import type { ServerConfig } from "../config.js";
import { renderData, renderErrors } from "../lib/response.js";
import { ServiceError } from "../errors.js";

export function metricsRouter(config: ServerConfig): Router {
  const router = Router();
  router.get("/api/metrics", async (_req, res) => {
    const file = path.join(config.modelsDir, "metrics.json");
    let raw: string;
    try {
      raw = await fs.readFile(file, "utf8");
    } catch (e) {
      renderErrors(res, new ServiceError({
        code: "metrics_unavailable",
        message: `metrics.json not found at ${file}`,
        cause: e,
      }));
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      renderErrors(res, new ServiceError({
        code: "metrics_unavailable",
        message: "metrics.json is not valid JSON",
        cause: e,
      }));
      return;
    }
    if (!Value.Check(MetricsSchema, parsed)) {
      renderErrors(res, new ServiceError({
        code: "metrics_unavailable",
        message: "metrics.json does not match MetricsSchema",
      }));
      return;
    }
    const fsPath = path.join(config.modelsDir, "feature_selection.json");
    let featureSelection: unknown = undefined;
    try {
      const fsRaw = await fs.readFile(fsPath, "utf8");
      featureSelection = JSON.parse(fsRaw);
    } catch {
      // file absent, unreadable, or invalid JSON: omit field from response
    }
    renderData(res, { ...(parsed as object), feature_selection: featureSelection });
  });
  return router;
}
