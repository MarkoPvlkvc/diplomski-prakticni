import { Value } from "@sinclair/typebox/value";
import { ChatRequestSchema, type ChatRequest } from "@shared/schemas";
import { ok, err, type Result } from "../lib/result.js";
import { ServiceError } from "../errors.js";

function parse(payload: unknown): Result<ChatRequest, ServiceError[]> {
  if (Value.Check(ChatRequestSchema, payload)) {
    return ok({
      sessionId: payload.sessionId,
      message: payload.message,
      activeModel: payload.activeModel,
      persona: payload.persona,
    });
  }
  const errors: ServiceError[] = [];
  for (const e of Value.Errors(ChatRequestSchema, payload)) {
    const field = e.path ? e.path.slice(1) : undefined;
    errors.push(
      new ServiceError({ code: "validation_failed", message: e.message, field }),
    );
  }
  if (errors.length === 0) {
    errors.push(
      new ServiceError({
        code: "validation_failed",
        message: "payload did not match Chat schema",
      }),
    );
  }
  return err(errors);
}

export const ChatForm = { parse };
