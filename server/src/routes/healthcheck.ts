import { Router } from "express";

export function healthcheckRouter(): Router {
  const router = Router();
  router.get("/api/healthcheck", (_req, res) => {
    res.json({ data: { ok: true } });
  });
  return router;
}
