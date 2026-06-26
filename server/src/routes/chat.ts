import { Router } from "express";
import { ChatForm } from "../forms/ChatForm.js";
import { renderErrors } from "../lib/response.js";
import { startSse } from "../lib/sse.js";
import { isOk } from "../lib/result.js";
import type { ChatService } from "../services/agent/runChat.js";

export function chatRouter(service: ChatService): Router {
  const router = Router();
  router.post("/api/chat", async (req, res) => {
    const parsed = ChatForm.parse(req.body);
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
