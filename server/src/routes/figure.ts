import path from "node:path";
import fs from "node:fs";
import { Router } from "express";
import type { ServerConfig } from "../config.js";
import { renderErrors } from "../lib/response.js";
import { ServiceError } from "../errors.js";

const SAFE_NAME = /^[a-zA-Z0-9_-]+\.png$/;

export function figureRouter(config: ServerConfig): Router {
  const router = Router();
  router.get("/api/figure/:name", (req, res) => {
    const name = req.params.name;
    if (!SAFE_NAME.test(name)) {
      renderErrors(res, new ServiceError({
        code: "bad_request",
        message: "figure name must match /^[a-zA-Z0-9_-]+\\.png$/",
      }));
      return;
    }
    const file = path.join(config.figuresDir, name);
    if (!fs.existsSync(file)) {
      renderErrors(res, new ServiceError({
        code: "figure_not_found",
        message: `figure not found: ${name}`,
      }));
      return;
    }
    res.type("image/png");
    const stream = fs.createReadStream(file);
    stream.on("error", (err) => {
      if (!res.headersSent) {
        renderErrors(res, new ServiceError({
          code: "figure_not_found",
          message: `failed to read figure: ${err.message}`,
          cause: err,
        }));
      } else {
        res.destroy(err);
      }
    });
    stream.pipe(res);
  });
  return router;
}
